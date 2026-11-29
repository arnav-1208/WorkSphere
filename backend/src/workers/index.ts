
import { workflowWorker } from "./workflowWorker";
import { notificationWorker } from "./notificationWorker";
import { redisConnection } from "../queues/redis";

console.log("WorkSphere background workers starting...");

workflowWorker.on("ready", () => {
  console.log("Workflow background worker started.");
});

notificationWorker.on("ready", () => {
  console.log("Notification background worker started.");
});

async function shutdown(signal: string) {
  console.log(`${signal} received. Shutting down workers...`);

  try {
    await Promise.all([
      workflowWorker.close(),
      notificationWorker.close(),
    ]);

    await redisConnection.quit();

    console.log("All background workers shut down successfully.");
    process.exit(0);
  } catch (error) {
    console.error("Worker shutdown error:", error);
    process.exit(1);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
