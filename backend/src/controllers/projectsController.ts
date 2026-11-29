
import { Request, Response } from "express";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";
import { emitOrganizationEvent } from "../realtime/realtimeService";

const PROJECT_STATUSES = [
  "PLANNING",
  "IN_PROGRESS",
  "ON_HOLD",
  "COMPLETED",
] as const;

const PROJECT_PRIORITIES = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
] as const;

// GET /api/projects
export async function getProjects(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    const result = await pool.query(
      `SELECT id, organization_id, name, description, status, priority,
              created_by, created_at, updated_at
       FROM projects
       WHERE organization_id = $1
       ORDER BY created_at DESC`,
      [req.auth.organizationId]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      projects: result.rows,
    });
  } catch (error) {
    console.error("Get projects error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch projects",
    });
  }
}

// GET /api/projects/:id
export async function getProjectById(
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
      `SELECT id, organization_id, name, description, status, priority,
              created_by, created_at, updated_at
       FROM projects
       WHERE id = $1 AND organization_id = $2`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Project not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      project: result.rows[0],
    });
  } catch (error) {
    console.error("Get project error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch project",
    });
  }
}

// POST /api/projects
export async function createProject(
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

    const {
      name,
      description = null,
      status = "PLANNING",
      priority = "MEDIUM",
    } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({
        success: false,
        message: "Project name is required",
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

    if (!PROJECT_STATUSES.includes(status)) {
      res.status(400).json({
        success: false,
        message: "Invalid project status",
      });
      return;
    }

    if (!PROJECT_PRIORITIES.includes(priority)) {
      res.status(400).json({
        success: false,
        message: "Invalid project priority",
      });
      return;
    }

    const result = await pool.query(
      `INSERT INTO projects
         (organization_id, name, description, status, priority, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, organization_id, name, description, status, priority,
                 created_by, created_at, updated_at`,
      [
        req.auth.organizationId,
        name.trim(),
        description,
        status,
        priority,
        req.auth.membershipId,
      ]
    );

    const project = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "PROJECT",
      entityId: project.id,
      action: "PROJECT_CREATED",
      details: {
        name: project.name,
        status: project.status,
        priority: project.priority,
      },
    });

    // Real-time project creation event
    emitOrganizationEvent(
      req.auth.organizationId,
      "project:created",
      {
        project,
        actorMembershipId: req.auth.membershipId,
      }
    );

    res.status(201).json({
      success: true,
      message: "Project created successfully",
      project,
    });
  } catch (error) {
    console.error("Create project error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create project",
    });
  }
}

// PATCH /api/projects/:id
export async function updateProject(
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

    const { name, description, status, priority } = req.body;

    // Fetch previous project details for activity history.
    const previousResult = await pool.query(
      `SELECT id, name, description, status, priority
       FROM projects
       WHERE id = $1 AND organization_id = $2`,
      [req.params.id, req.auth.organizationId]
    );

    if (previousResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Project not found",
      });
      return;
    }

    const previousProject = previousResult.rows[0];

    const updates: string[] = [];
    const values: unknown[] = [];

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        res.status(400).json({
          success: false,
          message: "Project name cannot be empty",
        });
        return;
      }

      values.push(name.trim());
      updates.push(`name = $${values.length}`);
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
      if (!PROJECT_STATUSES.includes(status)) {
        res.status(400).json({
          success: false,
          message: "Invalid project status",
        });
        return;
      }

      values.push(status);
      updates.push(`status = $${values.length}`);
    }

    if (priority !== undefined) {
      if (!PROJECT_PRIORITIES.includes(priority)) {
        res.status(400).json({
          success: false,
          message: "Invalid project priority",
        });
        return;
      }

      values.push(priority);
      updates.push(`priority = $${values.length}`);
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
    const projectIdPosition = values.length;

    values.push(req.auth.organizationId);
    const organizationIdPosition = values.length;

    const result = await pool.query(
      `UPDATE projects
       SET ${updates.join(", ")}
       WHERE id = $${projectIdPosition}
         AND organization_id = $${organizationIdPosition}
       RETURNING id, organization_id, name, description, status, priority,
                 created_by, created_at, updated_at`,
      values
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Project not found",
      });
      return;
    }

    const updatedProject = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "PROJECT",
      entityId: updatedProject.id,
      action: "PROJECT_UPDATED",
      details: {
        previous: {
          name: previousProject.name,
          description: previousProject.description,
          status: previousProject.status,
          priority: previousProject.priority,
        },
        updated: {
          name: updatedProject.name,
          description: updatedProject.description,
          status: updatedProject.status,
          priority: updatedProject.priority,
        },
      },
    });

    // Real-time project update event
    emitOrganizationEvent(
      req.auth.organizationId,
      "project:updated",
      {
        project: updatedProject,
        actorMembershipId: req.auth.membershipId,
      }
    );

    res.status(200).json({
      success: true,
      message: "Project updated successfully",
      project: updatedProject,
    });
  } catch (error) {
    console.error("Update project error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update project",
    });
  }
}

// DELETE /api/projects/:id
export async function deleteProject(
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
      `DELETE FROM projects
       WHERE id = $1 AND organization_id = $2
       RETURNING id, name, status, priority`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Project not found",
      });
      return;
    }

    const deletedProject = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "PROJECT",
      entityId: deletedProject.id,
      action: "PROJECT_DELETED",
      details: {
        name: deletedProject.name,
        status: deletedProject.status,
        priority: deletedProject.priority,
      },
    });

    // Real-time project deletion event
    emitOrganizationEvent(
      req.auth.organizationId,
      "project:deleted",
      {
        projectId: deletedProject.id,
        actorMembershipId: req.auth.membershipId,
      }
    );

    res.status(200).json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    console.error("Delete project error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23503"
    ) {
      res.status(409).json({
        success: false,
        message: "This project has related records and cannot be deleted yet",
      });
      return;
    }

    res.status(500).json({
      success: false,
      message: "Failed to delete project",
    });
  }
}
