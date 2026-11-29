
import {
  enqueueNotification,
  NotificationJobData,
} from "../queues/notificationQueue";

export async function sendNotification(
  data: NotificationJobData
): Promise<void> {
  if (!data.organizationId || !data.recipientMembershipId) {
    throw new Error("Organization and recipient membership are required.");
  }

  if (!data.title.trim() || !data.message.trim()) {
    throw new Error("Notification title and message are required.");
  }

  await enqueueNotification(data);
}
