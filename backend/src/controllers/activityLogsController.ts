
import { Request, Response } from "express";
import { pool } from "../config/database";

// GET /api/activity-logs
export const getActivityLogs = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const page = Math.max(
      1,
      Number.parseInt(req.query.page as string, 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(req.query.limit as string, 10) || 20
      )
    );

    const offset = (page - 1) * limit;

    const entityType = req.query.entityType as string | undefined;
    const entityId = req.query.entityId as string | undefined;

    const conditions: string[] = ["organization_id = $1"];
    const values: unknown[] = [organizationId];

    if (entityType) {
      values.push(entityType);
      conditions.push(`entity_type = $${values.length}`);
    }

    if (entityId) {
      values.push(entityId);
      conditions.push(`entity_id = $${values.length}`);
    }

    const whereClause = conditions.join(" AND ");

    const countResult = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM activity_logs
       WHERE ${whereClause}`,
      values
    );

    const total = countResult.rows[0].total;

    const result = await pool.query(
      `SELECT
         id,
         actor_id AS "actorMembershipId",
         entity_type AS "entityType",
         entity_id AS "entityId",
         action,
         details,
         created_at AS "createdAt"
       FROM activity_logs
       WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${values.length + 1}
       OFFSET $${values.length + 2}`,
      [...values, limit, offset]
    );

    return res.status(200).json({
      success: true,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      activities: result.rows,
    });
  } catch (error) {
    console.error("Get activity logs error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch activity logs",
    });
  }
};

// GET /api/activity-logs/:id
export const getActivityLogById = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const { id } = req.params;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         actor_id AS "actorMembershipId",
         entity_type AS "entityType",
         entity_id AS "entityId",
         action,
         details,
         created_at AS "createdAt"
       FROM activity_logs
       WHERE id = $1 AND organization_id = $2`,
      [id, organizationId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Activity log not found",
      });
    }

    return res.status(200).json({
      success: true,
      activity: result.rows[0],
    });
  } catch (error) {
    console.error("Get activity log error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch activity log",
    });
  }
};
