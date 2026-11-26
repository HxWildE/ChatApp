import { getRabbitChannel } from "../services/rabbitmqService.js";
import redis, { getDeterministicRoomId, appendMessageToCache } from "../services/redisService.js";
import Message from "../models/Message.js";
import { io } from "../socket/socket.js";

/**
 * Background consumer that drains the RabbitMQ queue, persists to MongoDB,
 * updates Redis cache, and emits Socket.IO real-time events.
 */
export const startMessageConsumer = async () => {
  const channel = getRabbitChannel();
  if (!channel) {
    console.warn("⚠️ [Worker] RabbitMQ channel not available. Consumer not started.");
    return;
  }

  // Backpressure control: Process at most 10 unacknowledged messages at a time
  await channel.prefetch(10);

  console.log("🟢 [Worker] Message Consumer started, listening on 'chat.messages.queue'...");

  channel.consume("chat.messages.queue", async (msg) => {
    if (!msg) return;

    try {
      const payload = JSON.parse(msg.content.toString());
      const { _id, senderId, receiverId, text, image, status, createdAt } = payload;

      // 1. Idempotency Check using Redis SETNX (Prevents duplicate message creation on network retries)
      const dedupKey = `msg:dedup:${_id}`;
      let isNew = true;
      try {
        const result = await redis.set(dedupKey, "PROCESSING", "NX", "EX", 60);
        isNew = !!result;
      } catch (redisErr) {
        // If Redis is temporarily unreachable, proceed with DB insert rather than dropping messages
        console.warn("⚠️ [Worker Redis Warning]:", redisErr.message);
      }

      if (!isNew) {
        console.warn(`⚠️ [Worker] Duplicate message ${_id} dropped.`);
        channel.ack(msg);
        return;
      }

      // 2. Persist to MongoDB Atlas
      let newMsgDoc = await Message.findById(_id);
      if (!newMsgDoc) {
        newMsgDoc = await Message.create({
          _id,
          senderId,
          receiverId,
          text,
          image,
          status: status || 'sent',
          createdAt: createdAt ? new Date(createdAt) : new Date(),
        });
      }

      // 3. Update Redis In-Memory Cache (ZSET with score=timestamp)
      const roomId = getDeterministicRoomId(senderId, receiverId);
      await appendMessageToCache(roomId, newMsgDoc);

      // 4. Real-Time Push via Socket.IO User Room
      // Supports multiple tabs / mobile + laptop seamlessly
      io.to(receiverId.toString()).emit("newMessage", newMsgDoc);

      // 5. Acknowledge message removal from RabbitMQ broker
      channel.ack(msg);
    } catch (err) {
      console.error("🔴 [Worker Error] Failed processing message:", err);
      // Permanent error (e.g. malformed data) -> Reject without requeue (routes to DLQ)
      channel.reject(msg, false);
    }
  });
};
