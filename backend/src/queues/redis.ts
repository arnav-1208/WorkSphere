
import dotenv from "dotenv";
import IORedis from "ioredis";

// Load environment variables for both API and worker processes.
dotenv.config();

const redisUrl =
  process.env.REDIS_URL || "redis://127.0.0.1:6379";

export const redisConnection = new IORedis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
  lazyConnect: true,
});

redisConnection.on("connect", () => {
  console.log("Redis connection established.");
});

redisConnection.on("error", (error: Error) => {
  console.error("Redis connection error:", error.message);
});

redisConnection.on("close", () => {
  console.warn("Redis connection closed.");
});
