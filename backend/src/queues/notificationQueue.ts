
import { Queue } from "bullmq";
import { redisConnection } from "./redis";

export interface NotificationJobData {
  organizationId: string;
  recipientMembershipId: string;
  title: string;
  message: string;
  type: string;
  entityType?: string;
  entityId?: string;
}

export const notificationQueue = new Queue<NotificationJobData>(
  "notification-queue",
  {
    connection: redisConnection,
    defaultJobOptions: {
      attempts: 5,
      backoff: {
        type: "exponential",
        delay: 2000,
      },
      removeOnComplete: {
        age: 86400,
        count: 1000,
      },
      removeOnFail: false,
    },
  }
);


export async function enqueueNotification(
  data: NotificationJobData
): Promise<void> {
  await notificationQueue.add("create-notification", data);
}
