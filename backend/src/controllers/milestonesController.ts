import { Request, Response } from "express";
import { pool } from "../config/database";
import { emitOrganizationEvent } from "../realtime/realtimeService";

const MILESTONE_STATUSES = [
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "ON_HOLD",
] as const;

// Real-time delivery should never break a successful database operation.
function emitMilestoneEvent(
  organizationId: string,
  event: string,
  data: Record<string, unknown>
): void {
  try {
    emitOrganizationEvent(organizationId, event, data);
  } catch (error) {
    console.error(`Milestone real-time event error (${event}):`, error);
  }
}

// GET /api/milestones
export async function getMilestones(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { projectId } = req.query;

    const result = await pool.query(
      `SELECT id, organization_id, project_id, title, description,
              status, due_date, created_by, created_at, updated_at
       FROM project_milestones
       WHERE organization_id = $1
         AND ($2::uuid IS NULL OR project_id = $2::uuid)
       ORDER BY created_at DESC`,
      [req.auth.organizationId, projectId || null]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      milestones: result.rows,
    });
  } catch (error) {
    console.error("Get milestones error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch milestones",
    });
  }
}

// GET /api/milestones/:id
export async function getMilestoneById(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const result = await pool.query(
      `SELECT id, organization_id, project_id, title, description,
              status, due_date, created_by, created_at, updated_at
       FROM project_milestones
       WHERE id = $1 AND organization_id = $2`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Milestone not found" });
      return;
    }

    res.status(200).json({
      success: true,
      milestone: result.rows[0],
    });
  } catch (error) {
    console.error("Get milestone error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch milestone",
    });
  }
}

// POST /api/milestones
export async function createMilestone(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const {
      projectId,
      title,
      description = null,
      status = "PLANNED",
      dueDate = null,
    } = req.body;

    if (
      typeof projectId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId)
    ) {
      res.status(400).json({ success: false, message: "Valid project ID is required" });
      return;
    }

    if (typeof title !== "string" || !title.trim()) {
      res.status(400).json({ success: false, message: "Milestone title is required" });
      return;
    }

    if (description !== null && typeof description !== "string") {
      res.status(400).json({ success: false, message: "Description must be text or null" });
      return;
    }

    if (!MILESTONE_STATUSES.includes(status)) {
      res.status(400).json({ success: false, message: "Invalid milestone status" });
      return;
    }

    if (
      dueDate !== null &&
      (typeof dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
    ) {
      res.status(400).json({
        success: false,
        message: "Due date must use YYYY-MM-DD format or null",
      });
      return;
    }

    const project = await pool.query(
      `SELECT id FROM projects
       WHERE id = $1 AND organization_id = $2`,
      [projectId, req.auth.organizationId]
    );

    if (project.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Project not found in your organization",
      });
      return;
    }

    const result = await pool.query(
      `INSERT INTO project_milestones
         (organization_id, project_id, title, description, status, due_date, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, organization_id, project_id, title, description,
                 status, due_date, created_by, created_at, updated_at`,
      [
        req.auth.organizationId,
        projectId,
        title.trim(),
        description,
        status,
        dueDate,
        req.auth.membershipId,
      ]
    );

    const milestone = result.rows[0];

    emitMilestoneEvent(req.auth.organizationId, "milestone:created", {
      milestone,
      actorMembershipId: req.auth.membershipId,
    });

    res.status(201).json({
      success: true,
      message: "Milestone created successfully",
      milestone,
    });
  } catch (error) {
    console.error("Create milestone error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create milestone",
    });
  }
}

// PATCH /api/milestones/:id
export async function updateMilestone(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { title, description, status, dueDate } = req.body;
    const updates: string[] = [];
    const values: unknown[] = [];

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        res.status(400).json({
          success: false,
          message: "Milestone title cannot be empty",
        });
        return;
      }

      values.push(title.trim());
      updates.push(`title = $${values.length}`);
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        res.status(400).json({
          success: false,
          message: "Description must be text or null",
        });
        return;
      }

      values.push(description);
      updates.push(`description = $${values.length}`);
    }

    if (status !== undefined) {
      if (!MILESTONE_STATUSES.includes(status)) {
        res.status(400).json({ success: false, message: "Invalid milestone status" });
        return;
      }

      values.push(status);
      updates.push(`status = $${values.length}`);
    }

    if (dueDate !== undefined) {
      if (
        dueDate !== null &&
        (typeof dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
      ) {
        res.status(400).json({
          success: false,
          message: "Due date must use YYYY-MM-DD format or null",
        });
        return;
      }

      values.push(dueDate);
      updates.push(`due_date = $${values.length}`);
    }

    if (updates.length === 0) {
      res.status(400).json({
        success: false,
        message: "No valid fields provided to update",
      });
      return;
    }

    updates.push("updated_at = NOW()");

    values.push(req.params.id);
    const milestoneIdPosition = values.length;

    values.push(req.auth.organizationId);
    const organizationIdPosition = values.length;

    const result = await pool.query(
      `UPDATE project_milestones
       SET ${updates.join(", ")}
       WHERE id = $${milestoneIdPosition}
         AND organization_id = $${organizationIdPosition}
       RETURNING id, organization_id, project_id, title, description,
                 status, due_date, created_by, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Milestone not found" });
      return;
    }

    const milestone = result.rows[0];

    emitMilestoneEvent(req.auth.organizationId, "milestone:updated", {
      milestone,
      actorMembershipId: req.auth.membershipId,
    });

    res.status(200).json({
      success: true,
      message: "Milestone updated successfully",
      milestone,
    });
  } catch (error) {
    console.error("Update milestone error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update milestone",
    });
  }
}

// DELETE /api/milestones/:id
export async function deleteMilestone(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const result = await pool.query(
      `DELETE FROM project_milestones
       WHERE id = $1 AND organization_id = $2
       RETURNING id, project_id`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Milestone not found" });
      return;
    }

    const deletedMilestone = result.rows[0];

    emitMilestoneEvent(req.auth.organizationId, "milestone:deleted", {
      milestoneId: deletedMilestone.id,
      projectId: deletedMilestone.project_id,
      actorMembershipId: req.auth.membershipId,
    });

    res.status(200).json({
      success: true,
      message: "Milestone deleted successfully",
    });
  } catch (error) {
    console.error("Delete milestone error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete milestone",
    });
  }
}