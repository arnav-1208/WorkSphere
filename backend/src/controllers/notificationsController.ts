
import { Request, Response } from "express";
import { pool } from "../config/database";
import { emitMembershipEvent } from "../realtime/realtimeService";

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );

// Prevent real-time delivery failures from affecting successful database operations.
function emitNotificationEvent(
  membershipId: string,
  event: string,
  data: Record<string, unknown>
): void {
  try {
    emitMembershipEvent(membershipId, event, data);
  } catch (error) {
    console.error("Notification real-time event error:", error);
  }
}

// GET /api/notifications
export async function getNotifications(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const result = await pool.query(
      `SELECT id, type, title, message, entity_type, entity_id,
              is_read, read_at, created_at
       FROM notifications
       WHERE organization_id = $1
         AND recipient_membership_id = $2
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.auth.organizationId, req.auth.membershipId]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      notifications: result.rows,
    });
  } catch (error) {
    console.error("Get notifications error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch notifications",
    });
  }
}

// PATCH /api/notifications/:id/read
export async function markNotificationAsRead(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (!isUuid(req.params.id)) {
      res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
      return;
    }

    const result = await pool.query(
      `UPDATE notifications
       SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
       WHERE id = $1
         AND organization_id = $2
         AND recipient_membership_id = $3
       RETURNING id, is_read, read_at`,
      [
        req.params.id,
        req.auth.organizationId,
        req.auth.membershipId,
      ]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Notification not found",
      });
      return;
    }

    emitNotificationEvent(
      req.auth.membershipId,
      "notification:read",
      {
        notificationId: result.rows[0].id,
      }
    );

    res.status(200).json({
      success: true,
      message: "Notification marked as read",
      notification: result.rows[0],
    });
  } catch (error) {
    console.error("Mark notification read error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update notification",
    });
  }
}

// PATCH /api/notifications/read-all
export async function markAllNotificationsAsRead(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const result = await pool.query(
      `UPDATE notifications
       SET is_read = TRUE, read_at = NOW()
       WHERE organization_id = $1
         AND recipient_membership_id = $2
         AND is_read = FALSE
       RETURNING id`,
      [req.auth.organizationId, req.auth.membershipId]
    );

    if ((result.rowCount || 0) > 0) {
      emitNotificationEvent(
        req.auth.membershipId,
        "notification:read",
        {
          updatedCount: result.rowCount,
        }
      );
    }

    res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      updatedCount: result.rowCount,
    });
  } catch (error) {
    console.error("Mark all notifications read error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update notifications",
    });
  }
}

// GET /api/notifications/unread-count
export async function getUnreadNotificationCount(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const result = await pool.query(
      `SELECT COUNT(*)::INTEGER AS unread_count
       FROM notifications
       WHERE organization_id = $1
         AND recipient_membership_id = $2
         AND is_read = FALSE`,
      [req.auth.organizationId, req.auth.membershipId]
    );

    res.status(200).json({
      success: true,
      unreadCount: result.rows[0].unread_count,
    });
  } catch (error) {
    console.error("Unread notification count error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch unread notification count",
    });
  }
}
