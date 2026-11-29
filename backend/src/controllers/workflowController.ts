
import { Request, Response } from "express";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";

const VALID_TRIGGERS = [
  "TASK_CREATED",
  "TASK_UPDATED",
  "TASK_STATUS_CHANGED",
  "TASK_ASSIGNED",
  "TASK_OVERDUE",
] as const;

const VALID_ACTIONS = [
  "SEND_NOTIFICATION",
  "CHANGE_PRIORITY",
  "ASSIGN_USER",
] as const;

const isValidUUID = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const isValidRuleArray = (
  value: unknown
): value is Record<string, unknown>[] =>
  Array.isArray(value) &&
  value.every(
    (item) =>
      item !== null &&
      typeof item === "object" &&
      !Array.isArray(item)
  );

const hasValidActions = (
  actions: Record<string, unknown>[]
): boolean =>
  actions.length > 0 &&
  actions.every(
    (action) =>
      typeof action.type === "string" &&
      (VALID_ACTIONS as readonly string[]).includes(action.type)
  );

const canManageWorkflows = (role: string | undefined): boolean =>
  ["OWNER", "ADMIN", "PROJECT_MANAGER"].includes(role || "");

const workflowFields = `
  id,
  name,
  description,
  trigger_event AS "triggerEvent",
  conditions,
  actions,
  is_active AS "isActive",
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

// GET /api/workflows
export const getWorkflowRules = async (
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

    const result = await pool.query(
      `SELECT ${workflowFields}
       FROM workflow_rules
       WHERE organization_id = $1
       ORDER BY created_at DESC`,
      [organizationId]
    );

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      workflows: result.rows,
    });
  } catch (error) {
    console.error("Get workflow rules error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch workflow rules",
    });
  }
};

// POST /api/workflows
export const createWorkflowRule = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const role = req.auth?.role;

    const {
      name,
      description = null,
      triggerEvent,
      conditions = [],
      actions,
    } = req.body;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!canManageWorkflows(role)) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions to create workflows",
      });
    }

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Workflow name must contain 2 to 150 characters",
      });
    }

    if (
      description !== null &&
      typeof description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be text or null",
      });
    }

    if (
      typeof triggerEvent !== "string" ||
      !(VALID_TRIGGERS as readonly string[]).includes(triggerEvent)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid workflow trigger event",
      });
    }

    if (
      !isValidRuleArray(conditions) ||
      !isValidRuleArray(actions)
    ) {
      return res.status(400).json({
        success: false,
        message: "Conditions and actions must be arrays of objects",
      });
    }

    if (!hasValidActions(actions)) {
      return res.status(400).json({
        success: false,
        message: "At least one valid workflow action is required",
      });
    }

    const result = await pool.query(
      `INSERT INTO workflow_rules (
         organization_id,
         name,
         description,
         trigger_event,
         conditions,
         actions,
         created_by
       )
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)
       RETURNING ${workflowFields}`,
      [
        organizationId,
        name.trim(),
        description,
        triggerEvent,
        JSON.stringify(conditions),
        JSON.stringify(actions),
        membershipId,
      ]
    );

    const workflow = result.rows[0];

    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "WORKFLOW",
      entityId: workflow.id,
      action: "WORKFLOW_CREATED",
      details: {
        name: workflow.name,
        triggerEvent: workflow.triggerEvent,
        actions: workflow.actions,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Workflow rule created successfully",
      workflow,
    });
  } catch (error) {
    console.error("Create workflow rule error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create workflow rule",
    });
  }
};

// PATCH /api/workflows/:id
export const updateWorkflowRule = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const role = req.auth?.role;
    const { id } = req.params;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!canManageWorkflows(role)) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions",
      });
    }

    if (!isValidUUID(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workflow ID",
      });
    }

    const {
      name,
      description,
      triggerEvent,
      conditions,
      actions,
      isActive,
    } = req.body;

    const previousResult = await pool.query(
      `SELECT ${workflowFields}
       FROM workflow_rules
       WHERE id = $1 AND organization_id = $2`,
      [id, organizationId]
    );

    if (previousResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow rule not found",
      });
    }

    const previousWorkflow = previousResult.rows[0];

    const updates: string[] = [];
    const values: unknown[] = [];

    const addUpdate = (column: string, value: unknown) => {
      values.push(value);
      updates.push(`${column} = $${values.length}`);
    };

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        name.trim().length < 2 ||
        name.trim().length > 150
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid workflow name",
        });
      }

      addUpdate("name", name.trim());
    }

    if (description !== undefined) {
      if (
        description !== null &&
        typeof description !== "string"
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid description",
        });
      }

      addUpdate("description", description);
    }

    if (triggerEvent !== undefined) {
      if (
        typeof triggerEvent !== "string" ||
        !(VALID_TRIGGERS as readonly string[]).includes(triggerEvent)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid trigger event",
        });
      }

      addUpdate("trigger_event", triggerEvent);
    }

    if (conditions !== undefined) {
      if (!isValidRuleArray(conditions)) {
        return res.status(400).json({
          success: false,
          message: "Conditions must be an array of objects",
        });
      }

      values.push(JSON.stringify(conditions));
      updates.push(`conditions = $${values.length}::jsonb`);
    }

    if (actions !== undefined) {
      if (
        !isValidRuleArray(actions) ||
        !hasValidActions(actions)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid workflow actions",
        });
      }

      values.push(JSON.stringify(actions));
      updates.push(`actions = $${values.length}::jsonb`);
    }

    if (isActive !== undefined) {
      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }

      addUpdate("is_active", isActive);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    updates.push("updated_at = NOW()");

    values.push(id);
    const idPosition = values.length;

    values.push(organizationId);
    const organizationPosition = values.length;

    const result = await pool.query(
      `UPDATE workflow_rules
       SET ${updates.join(", ")}
       WHERE id = $${idPosition}
         AND organization_id = $${organizationPosition}
       RETURNING ${workflowFields}`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow rule not found",
      });
    }

    const updatedWorkflow = result.rows[0];

    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "WORKFLOW",
      entityId: updatedWorkflow.id,
      action: "WORKFLOW_UPDATED",
      details: {
        previous: previousWorkflow,
        updated: updatedWorkflow,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Workflow rule updated successfully",
      workflow: updatedWorkflow,
    });
  } catch (error) {
    console.error("Update workflow rule error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update workflow rule",
    });
  }
};

// DELETE /api/workflows/:id
export const deleteWorkflowRule = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const role = req.auth?.role;
    const { id } = req.params;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!["OWNER", "ADMIN"].includes(role || "")) {
      return res.status(403).json({
        success: false,
        message: "Only owners and admins can delete workflow rules",
      });
    }

    if (!isValidUUID(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid workflow ID",
      });
    }

    const result = await pool.query(
      `DELETE FROM workflow_rules
       WHERE id = $1 AND organization_id = $2
       RETURNING id, name, trigger_event`,
      [id, organizationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Workflow rule not found",
      });
    }

    const deletedWorkflow = result.rows[0];

    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "WORKFLOW",
      entityId: deletedWorkflow.id,
      action: "WORKFLOW_DELETED",
      details: {
        name: deletedWorkflow.name,
        triggerEvent: deletedWorkflow.trigger_event,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Workflow rule deleted successfully",
    });
  } catch (error) {
    console.error("Delete workflow rule error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete workflow rule",
    });
  }
};
