
import { Queue } from "bullmq";
import { redisConnection } from "./redis";

export type WorkflowEventType =
  | "TASK_CREATED"
  | "TASK_UPDATED"
  | "TASK_STATUS_CHANGED"
  | "TASK_ASSIGNED"
  | "TASK_OVERDUE";

export interface WorkflowJobData {
  organizationId: string;
  eventKey: string;
  eventType: WorkflowEventType;
  taskId: string;
  status?: string;
  priority?: string;
  assignedTo?: string | null;
}

export const workflowQueue = new Queue<WorkflowJobData>(
  "workflow-queue",
  {
    connection: redisConnection,
    defaultJobOptions: {
      attempts: 5,
      backoff: {
        type: "exponential",
        delay: 3000,
      },
      removeOnComplete: {
        age: 86400,
        count: 1000,
      },
      removeOnFail: false,
    },
  }
);

export async function enqueueWorkflowEvent(
  data: WorkflowJobData
): Promise<void> {
  await workflowQueue.add(data.eventType, data, {
    jobId: data.eventKey,
  });
}
