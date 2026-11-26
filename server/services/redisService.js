import "../config/env.js";
import Redis from "ioredis";

// Initialize Redis client with automatic retry strategy and offline queue
const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    // Exponential backoff capped at 2 seconds
    return Math.min(times * 100, 2000);
  },
  connectTimeout: 8000,
  enableOfflineQueue: true,
});

redis.on("connect", () => {
  console.log("🟢 [Redis] Connected to in-memory store successfully");
});

redis.on("error", (err) => {
  console.warn("⚠️ [Redis Warning]:", err.message);
});

/**
 * Creates a deterministic, sorted room ID for two user IDs
 * e.g. ("userB", "userA") -> "userA:userB"
 */
export const getDeterministicRoomId = (userA, userB) => {
  if (!userA || !userB) return "";
  return [userA.toString(), userB.toString()].sort().join(":");
};

/**
 * Fetch top 20 recent messages from Redis Sorted Set (ZSET)
 * Reverse ordered so the latest messages are fetched, then returned chronologically
 */
export const getCachedMessages = async (roomId) => {
  try {
    const key = `chat:messages:${roomId}`;
    // zrevrange fetches highest score (latest timestamp) down to index 19 (top 20)
    const raw = await redis.zrevrange(key, 0, 19);
    if (!raw || raw.length === 0) return null;

    // Parse and reverse back to chronological order (oldest to newest for UI)
    const messages = raw.map((item) => JSON.parse(item)).reverse();
    return messages;
  } catch (err) {
    console.warn("⚠️ [Redis] Read failed, falling back to MongoDB:", err.message);
    return null;
  }
};

/**
 * Cache batch of messages into Redis Sorted Set with automatic trimming and TTL jitter
 */
export const setCachedMessages = async (roomId, messages) => {
  if (!messages || messages.length === 0) return;
  try {
    const key = `chat:messages:${roomId}`;
    const pipeline = redis.pipeline();

    messages.forEach((msg) => {
      // Score = Epoch millisecond timestamp
      const score = new Date(msg.createdAt || Date.now()).getTime();
      pipeline.zadd(key, score, JSON.stringify(msg));
    });

    // Memory Capping: Keep only the latest 50 messages in RAM
    // Ranks 0 to -51 (all older than 50th latest) are pruned
    pipeline.zremrangebyrank(key, 0, -51);

    // TTL Jitter: 15 to 18 minutes (900s + 0-180s) to prevent Cache Avalanche
    const jitter = Math.floor(Math.random() * 180);
    pipeline.expire(key, 900 + jitter);

    await pipeline.exec();
  } catch (err) {
    console.warn("⚠️ [Redis] Batch cache write failed:", err.message);
  }
};

/**
 * Append a newly confirmed message to the active Redis cache
 * Only appends if the room's cache already exists (avoids partial/stale cache)
 */
export const appendMessageToCache = async (roomId, message) => {
  if (!message || !roomId) return;
  try {
    const key = `chat:messages:${roomId}`;
    const exists = await redis.exists(key);

    if (exists) {
      const score = new Date(message.createdAt || Date.now()).getTime();
      const pipeline = redis.pipeline();

      pipeline.zadd(key, score, JSON.stringify(message));
      // Re-cap to 50 items
      pipeline.zremrangebyrank(key, 0, -51);
      // Sliding window TTL: extend for another 15 minutes
      pipeline.expire(key, 900);

      await pipeline.exec();
    }
  } catch (err) {
    console.warn("⚠️ [Redis] Append message to cache failed:", err.message);
  }
};

export default redis;
