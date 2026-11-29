
import { pool } from "../config/database";
import { emitOrganizationEvent } from "../realtime/realtimeService";

interface ActivityLogInput {
  organizationId: string;
  actorId: string;
  entityType: string;
  entityId: string;
  action: string;
  details?: Record<string, unknown>;
}

interface ActivityLogRecord {
  id: string;
  actorMembershipId: string;
  entityType: string;
  entityId: string;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export async function recordActivity(
  activity: ActivityLogInput
): Promise<void> {
  try {
    const result = await pool.query<ActivityLogRecord>(
      `INSERT INTO activity_logs
        (
          organization_id,
          actor_id,
          entity_type,
          entity_id,
          action,
          details
        )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING
         id,
         actor_id AS "actorMembershipId",
         entity_type AS "entityType",
         entity_id AS "entityId",
         action,
         details,
         created_at AS "createdAt"`,
      [
        activity.organizationId,
        activity.actorId,
        activity.entityType,
        activity.entityId,
        activity.action,
        JSON.stringify(activity.details || {}),
      ]
    );

    const savedActivity = result.rows[0];

    if (savedActivity) {
      try {
        emitOrganizationEvent(
          activity.organizationId,
          "activity:created",
          { activity: savedActivity }
        );
      } catch (socketError) {
        console.error(
          "Activity realtime delivery failed:",
          socketError
        );
      }
    }
  } catch (error) {
    console.error("Activity logging failed:", error);
  }
}
