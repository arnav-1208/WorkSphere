
import { Request, Response } from "express";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";
import { emitOrganizationEvent } from "../realtime/realtimeService";

const STATUSES = ["TODO", "IN_PROGRESS", "DONE"] as const;

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const fields = `
  id, organization_id, task_id, title, description,
  status, assigned_to, due_date, created_by, created_at, updated_at
`;

function emitSubtaskEvent(
  organizationId: string,
  event: string,
  data: Record<string, unknown>
): void {
  try {
    emitOrganizationEvent(organizationId, event, data);
  } catch (error) {
    console.error(`Subtask real-time event error (${event}):`, error);
  }
}

// GET /api/subtasks/task/:taskId
export async function getSubtasks(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.taskId)) {
      res.status(400).json({ success: false, message: "Invalid task ID" });
      return;
    }

    const result = await pool.query(
      `SELECT ${fields}
       FROM subtasks
       WHERE task_id = $1 AND organization_id = $2
       ORDER BY created_at DESC`,
      [req.params.taskId, req.auth.organizationId]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      subtasks: result.rows,
    });
  } catch (error) {
    console.error("Get subtasks error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch subtasks" });
  }
}

// POST /api/subtasks
export async function createSubtask(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const {
      taskId,
      title,
      description = null,
      status = "TODO",
      assignedTo = null,
      dueDate = null,
    } = req.body;

    if (!isUuid(taskId)) {
      res.status(400).json({ success: false, message: "A valid taskId is required" });
      return;
    }

    if (typeof title !== "string" || !title.trim()) {
      res.status(400).json({ success: false, message: "Subtask title is required" });
      return;
    }

    if (title.trim().length > 255) {
      res.status(400).json({ success: false, message: "Subtask title must be 255 characters or fewer" });
      return;
    }

    if (description !== null && typeof description !== "string") {
      res.status(400).json({ success: false, message: "Description must be text or null" });
      return;
    }

    if (!STATUSES.includes(status)) {
      res.status(400).json({ success: false, message: "Invalid subtask status" });
      return;
    }

    if (assignedTo !== null && !isUuid(assignedTo)) {
      res.status(400).json({ success: false, message: "Invalid assignedTo membership ID" });
      return;
    }

    if (
      dueDate !== null &&
      (typeof dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
    ) {
      res.status(400).json({ success: false, message: "dueDate must use YYYY-MM-DD format or null" });
      return;
    }

    // Verify that the task belongs to the authenticated organization.
    const taskResult = await pool.query(
      `SELECT id FROM tasks
       WHERE id = $1 AND organization_id = $2`,
      [taskId, req.auth.organizationId]
    );

    if (taskResult.rows.length === 0) {
      res.status(404).json({ success: false, message: "Task not found in your organization" });
      return;
    }

    const result = await pool.query(
      `INSERT INTO subtasks
       (organization_id, task_id, title, description, status, assigned_to, due_date, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${fields}`,
      [
        req.auth.organizationId,
        taskId,
        title.trim(),
        description,
        status,
        assignedTo,
        dueDate,
        req.auth.membershipId,
      ]
    );

    const subtask = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TASK",
      entityId: taskId,
      action: "SUBTASK_CREATED",
      details: { subtaskId: subtask.id, title: subtask.title },
    });

    emitSubtaskEvent(req.auth.organizationId, "subtask:created", {
      subtask,
      actorMembershipId: req.auth.membershipId,
    });

    res.status(201).json({
      success: true,
      message: "Subtask created successfully",
      subtask,
    });
  } catch (error) {
    console.error("Create subtask error:", error);
    res.status(500).json({ success: false, message: "Failed to create subtask" });
  }
}

// PATCH /api/subtasks/:id
export async function updateSubtask(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.id)) {
      res.status(400).json({ success: false, message: "Invalid subtask ID" });
      return;
    }

    const { title, description, status, assignedTo, dueDate } = req.body;
    const updates: string[] = [];
    const values: unknown[] = [];

    const addUpdate = (column: string, value: unknown) => {
      values.push(value);
      updates.push(`${column} = $${values.length}`);
    };

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim() || title.trim().length > 255) {
        res.status(400).json({ success: false, message: "Invalid subtask title" });
        return;
      }
      addUpdate("title", title.trim());
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        res.status(400).json({ success: false, message: "Invalid description" });
        return;
      }
      addUpdate("description", description);
    }

    if (status !== undefined) {
      if (!STATUSES.includes(status)) {
        res.status(400).json({ success: false, message: "Invalid subtask status" });
        return;
      }
      addUpdate("status", status);
    }

    if (assignedTo !== undefined) {
      if (assignedTo !== null && !isUuid(assignedTo)) {
        res.status(400).json({ success: false, message: "Invalid assignedTo membership ID" });
        return;
      }
      addUpdate("assigned_to", assignedTo);
    }

    if (dueDate !== undefined) {
      if (
        dueDate !== null &&
        (typeof dueDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
      ) {
        res.status(400).json({ success: false, message: "Invalid due date" });
        return;
      }
      addUpdate("due_date", dueDate);
    }

    if (updates.length === 0) {
      res.status(400).json({ success: false, message: "No fields provided to update" });
      return;
    }

    updates.push("updated_at = NOW()");
    values.push(req.params.id);
    const idPosition = values.length;
    values.push(req.auth.organizationId);
    const orgPosition = values.length;

    const result = await pool.query(
      `UPDATE subtasks
       SET ${updates.join(", ")}
       WHERE id = $${idPosition} AND organization_id = $${orgPosition}
       RETURNING ${fields}`,
      values
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Subtask not found" });
      return;
    }

    const subtask = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TASK",
      entityId: subtask.task_id,
      action: "SUBTASK_UPDATED",
      details: { subtaskId: subtask.id, title: subtask.title },
    });

    emitSubtaskEvent(req.auth.organizationId, "subtask:updated", {
      subtask,
      actorMembershipId: req.auth.membershipId,
    });

    res.status(200).json({
      success: true,
      message: "Subtask updated successfully",
      subtask,
    });
  } catch (error) {
    console.error("Update subtask error:", error);
    res.status(500).json({ success: false, message: "Failed to update subtask" });
  }
}

// DELETE /api/subtasks/:id
export async function deleteSubtask(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.id)) {
      res.status(400).json({ success: false, message: "Invalid subtask ID" });
      return;
    }

    const result = await pool.query(
      `DELETE FROM subtasks
       WHERE id = $1 AND organization_id = $2
       RETURNING id, task_id, title`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Subtask not found" });
      return;
    }

    const deletedSubtask = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TASK",
      entityId: deletedSubtask.task_id,
      action: "SUBTASK_DELETED",
      details: {
        subtaskId: deletedSubtask.id,
        title: deletedSubtask.title,
      },
    });

    emitSubtaskEvent(req.auth.organizationId, "subtask:deleted", {
      subtaskId: deletedSubtask.id,
      taskId: deletedSubtask.task_id,
      actorMembershipId: req.auth.membershipId,
    });

    res.status(200).json({
      success: true,
      message: "Subtask deleted successfully",
    });
  } catch (error) {
    console.error("Delete subtask error:", error);
    res.status(500).json({ success: false, message: "Failed to delete subtask" });
  }
}
