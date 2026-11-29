
import { Request, Response } from "express";
import { randomUUID } from "crypto";
import { pool } from "../config/database";
import { enqueueWorkflowEvent } from "../queues/workflowQueue";
import { recordActivity } from "../services/activityLogService";
import {
  emitOrganizationEvent,
  emitMembershipEvent,
} from "../realtime/realtimeService";

const TASK_STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE"] as const;
const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const taskFields = `
  id, organization_id, project_id, title, description,
  status, priority, created_by, assigned_to, due_date,
  version, created_at, updated_at
`;

// GET /api/tasks
export async function getTasks(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const result = await pool.query(
      `SELECT ${taskFields}
       FROM tasks
       WHERE organization_id = $1
       ORDER BY created_at DESC`,
      [req.auth.organizationId]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      tasks: result.rows,
    });
  } catch (error) {
    console.error("Get tasks error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
    });
  }
}

// GET /api/tasks/:id
export async function getTaskById(req: Request, res: Response): Promise<void> {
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
        message: "Invalid task ID",
      });
      return;
    }

    const result = await pool.query(
      `SELECT ${taskFields}
       FROM tasks
       WHERE id = $1 AND organization_id = $2`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Task not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      task: result.rows[0],
    });
  } catch (error) {
    console.error("Get task error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch task",
    });
  }
}

// POST /api/tasks
export async function createTask(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const {
      projectId,
      title,
      description = null,
      status = "TODO",
      priority = "MEDIUM",
      assignedTo = null,
      dueDate = null,
    } = req.body;

    if (!isUuid(projectId)) {
      res.status(400).json({
        success: false,
        message: "A valid projectId is required",
      });
      return;
    }

    if (typeof title !== "string" || !title.trim()) {
      res.status(400).json({
        success: false,
        message: "Task title is required",
      });
      return;
    }

    if (description !== null && typeof description !== "string") {
      res.status(400).json({
        success: false,
        message: "Description must be text or null",
      });
      return;
    }

    if (!TASK_STATUSES.includes(status)) {
      res.status(400).json({
        success: false,
        message: "Invalid task status",
      });
      return;
    }

    if (!TASK_PRIORITIES.includes(priority)) {
      res.status(400).json({
        success: false,
        message: "Invalid task priority",
      });
      return;
    }

    if (assignedTo !== null && !isUuid(assignedTo)) {
      res.status(400).json({
        success: false,
        message: "Invalid assignedTo membership ID",
      });
      return;
    }

    if (
      dueDate !== null &&
      (typeof dueDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
    ) {
      res.status(400).json({
        success: false,
        message: "dueDate must use YYYY-MM-DD format or null",
      });
      return;
    }

    const result = await pool.query(
      `INSERT INTO tasks
        (organization_id, project_id, title, description, status,
         priority, created_by, assigned_to, due_date, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1)
       RETURNING ${taskFields}`,
      [
        req.auth.organizationId,
        projectId,
        title.trim(),
        description,
        status,
        priority,
        req.auth.membershipId,
        assignedTo,
        dueDate,
      ]
    );

    const createdTask = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TASK",
      entityId: createdTask.id,
      action: "TASK_CREATED",
      details: {
        title: createdTask.title,
        status: createdTask.status,
        priority: createdTask.priority,
      },
    });

    // Real-time task creation event
    emitOrganizationEvent(
      req.auth.organizationId,
      "task:created",
      {
        task: createdTask,
        actorMembershipId: req.auth.membershipId,
      }
    );

    // Notify assigned member
    if (createdTask.assigned_to) {
      emitMembershipEvent(
        createdTask.assigned_to,
        "task:assigned",
        {
          task: createdTask,
          actorMembershipId: req.auth.membershipId,
        }
      );
    }

    // Queue workflow events
    try {
      await enqueueWorkflowEvent({
        organizationId: req.auth.organizationId,
        eventKey: randomUUID(),
        eventType: "TASK_CREATED",
        taskId: createdTask.id,
        status: createdTask.status,
        priority: createdTask.priority,
        assignedTo: createdTask.assigned_to,
      });

      if (createdTask.assigned_to) {
        await enqueueWorkflowEvent({
          organizationId: req.auth.organizationId,
          eventKey: randomUUID(),
          eventType: "TASK_ASSIGNED",
          taskId: createdTask.id,
          status: createdTask.status,
          priority: createdTask.priority,
          assignedTo: createdTask.assigned_to,
        });
      }
    } catch (workflowError) {
      console.error("Workflow enqueue failed:", workflowError);
    }

    res.status(201).json({
      success: true,
      message: "Task created successfully",
      task: createdTask,
    });
  } catch (error) {
    console.error("Create task error:", error);

    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "23503") {
        res.status(400).json({
          success: false,
          message:
            "Project or assigned member does not exist in this organization",
        });
        return;
      }

      if (error.code === "23514") {
        res.status(400).json({
          success: false,
          message: "Task data violates a database constraint",
        });
        return;
      }
    }

    res.status(500).json({
      success: false,
      message: "Failed to create task",
    });
  }
}

// PATCH /api/tasks/:id
export async function updateTask(req: Request, res: Response): Promise<void> {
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
        message: "Invalid task ID",
      });
      return;
    }

    const {
      projectId,
      title,
      description,
      status,
      priority,
      assignedTo,
      dueDate,
    } = req.body;

    const updates: string[] = [];
    const values: unknown[] = [];

    const addUpdate = (column: string, value: unknown) => {
      values.push(value);
      updates.push(`${column} = $${values.length}`);
    };

    if (projectId !== undefined) {
      if (!isUuid(projectId)) {
        res.status(400).json({
          success: false,
          message: "Invalid projectId",
        });
        return;
      }
      addUpdate("project_id", projectId);
    }

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        res.status(400).json({
          success: false,
          message: "Task title cannot be empty",
        });
        return;
      }
      addUpdate("title", title.trim());
    }

    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        res.status(400).json({
          success: false,
          message: "Description must be text or null",
        });
        return;
      }
      addUpdate("description", description);
    }

    if (status !== undefined) {
      if (!TASK_STATUSES.includes(status)) {
        res.status(400).json({
          success: false,
          message: "Invalid task status",
        });
        return;
      }
      addUpdate("status", status);
    }

    if (priority !== undefined) {
      if (!TASK_PRIORITIES.includes(priority)) {
        res.status(400).json({
          success: false,
          message: "Invalid task priority",
        });
        return;
      }
      addUpdate("priority", priority);
    }

    if (assignedTo !== undefined) {
      if (assignedTo !== null && !isUuid(assignedTo)) {
        res.status(400).json({
          success: false,
          message: "Invalid assignedTo membership ID",
        });
        return;
      }
      addUpdate("assigned_to", assignedTo);
    }

    if (dueDate !== undefined) {
      if (
        dueDate !== null &&
        (typeof dueDate !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
      ) {
        res.status(400).json({
          success: false,
          message: "dueDate must use YYYY-MM-DD format or null",
        });
        return;
      }
      addUpdate("due_date", dueDate);
    }

    if (updates.length === 0) {
      res.status(400).json({
        success: false,
        message: "No valid fields provided to update",
      });
      return;
    }

    // Fetch previous task values
    const previousTaskResult = await pool.query(
      `SELECT id, status, priority, assigned_to
       FROM tasks
       WHERE id = $1 AND organization_id = $2`,
      [req.params.id, req.auth.organizationId]
    );

    if (previousTaskResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Task not found",
      });
      return;
    }

    const previousTask = previousTaskResult.rows[0];

    updates.push("version = version + 1");
    updates.push("updated_at = NOW()");

    values.push(req.params.id);
    const taskIdPosition = values.length;

    values.push(req.auth.organizationId);
    const organizationIdPosition = values.length;

    const result = await pool.query(
      `UPDATE tasks
       SET ${updates.join(", ")}
       WHERE id = $${taskIdPosition}
         AND organization_id = $${organizationIdPosition}
       RETURNING ${taskFields}`,
      values
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Task not found",
      });
      return;
    }

    const updatedTask = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TASK",
      entityId: updatedTask.id,
      action: "TASK_UPDATED",
      details: {
        previousStatus: previousTask.status,
        newStatus: updatedTask.status,
        previousPriority: previousTask.priority,
        newPriority: updatedTask.priority,
        previousAssignee: previousTask.assigned_to,
        newAssignee: updatedTask.assigned_to,
      },
    });

    // Real-time task update event
    emitOrganizationEvent(
      req.auth.organizationId,
      "task:updated",
      {
        task: updatedTask,
        actorMembershipId: req.auth.membershipId,
      }
    );

    // Notify newly assigned member
    if (
      updatedTask.assigned_to &&
      previousTask.assigned_to !== updatedTask.assigned_to
    ) {
      emitMembershipEvent(
        updatedTask.assigned_to,
        "task:assigned",
        {
          task: updatedTask,
          actorMembershipId: req.auth.membershipId,
        }
      );
    }

    // Queue workflow events
    try {
      const baseEvent = {
        organizationId: req.auth.organizationId,
        taskId: updatedTask.id,
        status: updatedTask.status,
        priority: updatedTask.priority,
        assignedTo: updatedTask.assigned_to,
      };

      await enqueueWorkflowEvent({
        ...baseEvent,
        eventKey: randomUUID(),
        eventType: "TASK_UPDATED",
      });

      if (previousTask.status !== updatedTask.status) {
        await enqueueWorkflowEvent({
          ...baseEvent,
          eventKey: randomUUID(),
          eventType: "TASK_STATUS_CHANGED",
        });
      }

      if (
        previousTask.assigned_to !== updatedTask.assigned_to &&
        updatedTask.assigned_to
      ) {
        await enqueueWorkflowEvent({
          ...baseEvent,
          eventKey: randomUUID(),
          eventType: "TASK_ASSIGNED",
        });
      }
    } catch (workflowError) {
      console.error("Workflow enqueue failed:", workflowError);
    }

    res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    console.error("Update task error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23503"
    ) {
      res.status(400).json({
        success: false,
        message:
          "Project or assigned member does not exist in this organization",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Failed to update task",
    });
  }
}

// DELETE /api/tasks/:id
export async function deleteTask(req: Request, res: Response): Promise<void> {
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
        message: "Invalid task ID",
      });
      return;
    }

    const result = await pool.query(
      `DELETE FROM tasks
       WHERE id = $1 AND organization_id = $2
       RETURNING id`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Task not found",
      });
      return;
    }

    const deletedTaskId = result.rows[0].id;

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TASK",
      entityId: deletedTaskId,
      action: "TASK_DELETED",
      details: {},
    });

    // Real-time task deletion event
    emitOrganizationEvent(
      req.auth.organizationId,
      "task:deleted",
      {
        taskId: deletedTaskId,
        actorMembershipId: req.auth.membershipId,
      }
    );

    res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    console.error("Delete task error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete task",
    });
  }
}
