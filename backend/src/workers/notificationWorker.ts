
import { Worker, Job } from "bullmq";
import { redisConnection } from "../queues/redis";
import { NotificationJobData } from "../queues/notificationQueue";
import { pool } from "../config/database";
import { emitMembershipEvent } from "../realtime/realtimeService";
import { sendMembershipNotificationEmail } from "../services/notificationEmailService";

export const notificationWorker = new Worker<NotificationJobData>(
  "notification-queue",
  async (job: Job<NotificationJobData>) => {
    const {
      organizationId,
      recipientMembershipId,
      title,
      message,
      type,
      entityType,
      entityId,
    } = job.data;

    const result = await pool.query(
      `INSERT INTO notifications
        (organization_id, recipient_membership_id, type,
         title, message, entity_type, entity_id)
       SELECT $1, om.id, $3, $4, $5, $6, $7
       FROM organization_memberships om
       WHERE om.organization_id = $1
         AND om.id = $2
       RETURNING id, type, title, message, entity_type,
                 entity_id, is_read, read_at, created_at`,
      [
        organizationId,
        recipientMembershipId,
        type,
        title,
        message,
        entityType ?? null,
        entityId ?? null,
      ]
    );

    if (result.rowCount === 0) {
      throw new Error(
        "Notification recipient is not a member of this organization."
      );
    }

    const notification = result.rows[0];

    // Real-time notification delivery.
    try {
      emitMembershipEvent(
        recipientMembershipId,
        "notification:new",
        { notification }
      );
    } catch (error) {
      console.error(
        "Real-time notification delivery error:",
        error instanceof Error ? error.message : error
      );
    }

    // Email delivery is independent of in-app notification delivery.
    // Email failure must not fail or retry the notification job.
    try {
      await sendMembershipNotificationEmail(
        organizationId,
        recipientMembershipId,
        title,
        message
      );
    } catch (error) {
      console.error(
        "Background notification email delivery error:",
        error instanceof Error ? error.message : error
      );
    }

    console.log(`Notification job ${job.id} completed.`);
  },
  {
    connection: redisConnection,
    concurrency: 5,
  }
);

notificationWorker.on("failed", (job, error) => {
  console.error(
    `Notification job ${job?.id ?? "unknown"} failed:`,
    error.message
  );
});

notificationWorker.on("error", (error) => {
  console.error("Notification worker error:", error.message);
});
