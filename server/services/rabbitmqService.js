import "../config/env.js";
import amqp from "amqplib";

let connection = null;
let channel = null;

const EXCHANGE_NAME = "chat.exchange";
const QUEUE_NAME = "chat.messages.queue";
const ROUTING_KEY = "chat.msg.new";
const DLX_NAME = "chat.dlx";
const DLQ_NAME = "chat.dlq";

/**
 * Initializes RabbitMQ connection, confirm channel, and topology (Exchanges, Queues, DLQ)
 */
export const initRabbitMQ = async () => {
  try {
    const amqpUrl = process.env.RABBITMQ_URL || "amqp://localhost:5672";
    connection = await amqp.connect(amqpUrl);
    channel = await connection.createConfirmChannel();

    connection.on("error", (err) => {
      console.warn("⚠️ [RabbitMQ Connection Warning]:", err.message);
    });

    connection.on("close", () => {
      console.warn("⚠️ [RabbitMQ Connection Closed]. Channel cleared.");
      channel = null;
    });

    // 1. Declare Dead Letter Exchange (DLX) and Dead Letter Queue (DLQ)
    await channel.assertExchange(DLX_NAME, "direct", { durable: true });
    await channel.assertQueue(DLQ_NAME, { durable: true });
    await channel.bindQueue(DLQ_NAME, DLX_NAME, "chat.dead_letters");

    // 2. Declare Main Topic Exchange
    await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });

    // 3. Declare Main Queue with Dead Letter routing arguments
    await channel.assertQueue(QUEUE_NAME, {
      durable: true,
      arguments: {
        "x-dead-letter-exchange": DLX_NAME,
        "x-dead-letter-routing-key": "chat.dead_letters",
      },
    });

    // 4. Bind Main Queue to Topic Exchange with pattern 'chat.msg.*'
    await channel.bindQueue(QUEUE_NAME, EXCHANGE_NAME, "chat.msg.*");

    console.log("🟢 [RabbitMQ] Connected and topology configured (Exchange, Queue, DLQ ready)");
    return { connection, channel };
  } catch (err) {
    console.error("🔴 [RabbitMQ] Init failed:", err.message);
    channel = null;
    return null;
  }
};

/**
 * Publishes a chat message using Publisher Confirms
 * Guarantees message is stored before resolving
 */
export const publishChatMessage = async (payload) => {
  if (!channel) {
    throw new Error("RabbitMQ channel not ready");
  }

  return new Promise((resolve, reject) => {
    const buffer = Buffer.from(JSON.stringify(payload));

    channel.publish(
      EXCHANGE_NAME,
      ROUTING_KEY,
      buffer,
      { persistent: true },
      (err, ok) => {
        if (err) return reject(err);
        resolve(ok);
      }
    );
  });
};

export const getRabbitChannel = () => channel;
