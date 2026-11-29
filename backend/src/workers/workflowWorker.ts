
import { Worker, Job } from "bullmq";
import { redisConnection } from "../queues/redis";
import { WorkflowJobData } from "../queues/workflowQueue";
import { processWorkflowEvent } from "../services/workflowService";

export const workflowWorker = new Worker<WorkflowJobData>(
  "workflow-queue",
  async (job: Job<WorkflowJobData>) => {
    await processWorkflowEvent(job.data);

    console.log(
      `Workflow job ${job.id} completed (${job.data.eventType}).`
    );
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

workflowWorker.on("failed", (job, error) => {
  console.error(
    `Workflow job ${job?.id ?? "unknown"} failed:`,
    error.message
  );
});

workflowWorker.on("error", (error) => {
  console.error("Workflow worker error:", error.message);
});

workflowWorker.on("ready", () => {
  console.log("Workflow worker is ready.");
});
