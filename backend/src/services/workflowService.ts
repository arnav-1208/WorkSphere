
import { PoolClient } from "pg";
import { pool } from "../config/database";
import { emitMembershipEvent } from "../realtime/realtimeService";
import { sendMembershipNotificationEmail } from "./notificationEmailService";

type WorkflowEventType =
  | "TASK_CREATED"
  | "TASK_UPDATED"
  | "TASK_STATUS_CHANGED"
  | "TASK_ASSIGNED"
  | "TASK_OVERDUE";

interface WorkflowEvent {
  organizationId: string;
  eventKey: string;
  eventType: WorkflowEventType;
  taskId: string;
  status?: string;
  priority?: string;
  assignedTo?: string | null;
}

interface WorkflowAction {
  type: "CHANGE_PRIORITY" | "ASSIGN_USER" | "SEND_NOTIFICATION";
  priority?: string;
  userId?: string;
  title?: string;
  message?: string;
}

interface WorkflowCondition {
  field: "status" | "priority" | "assignedTo";
  operator: "EQUALS" | "NOT_EQUALS";
  value: string;
}

interface PendingNotification {
  organizationId: string;
  recipientMembershipId: string;
  title: string;
  message: string;
  notification: {
    id: string;
    type: string;
    title: string;
    message: string;
    entity_type: string | null;
    entity_id: string | null;
    is_read: boolean;
    read_at: string | null;
    created_at: string;
  };
}

function matchesConditions(
  conditions: WorkflowCondition[],
  event: WorkflowEvent
): boolean {
  return conditions.every((condition) => {
    const actualValue = event[condition.field];

    if (condition.operator === "EQUALS") {
      return actualValue === condition.value;
    }

    if (condition.operator === "NOT_EQUALS") {
      return actualValue !== condition.value;
    }

    return false;
  });
}

async function executeAction(
  client: PoolClient,
  action: WorkflowAction,
  event: WorkflowEvent,
  pendingNotifications: PendingNotification[]
): Promise<void> {
  if (action.type === "CHANGE_PRIORITY") {
    const allowedPriorities = ["LOW", "MEDIUM", "HIGH", "URGENT"];

    if (!action.priority || !allowedPriorities.includes(action.priority)) {
      throw new Error("Invalid priority in workflow action");
    }

    const result = await client.query(
      `UPDATE tasks
       SET priority = $1,
           updated_at = NOW(),
           version = version + 1
       WHERE organization_id = $2 AND id = $3
       RETURNING id`,
      [action.priority, event.organizationId, event.taskId]
    );

    if (result.rowCount === 0) {
      throw new Error("Task not found for priority update");
    }

    return;
  }

  if (action.type === "ASSIGN_USER") {
    if (!action.userId) {
      throw new Error("Workflow ASSIGN_USER action requires userId");
    }

    const member = await client.query(
      `SELECT id
       FROM organization_memberships
       WHERE organization_id = $1 AND id = $2`,
      [event.organizationId, action.userId]
    );

    if (member.rowCount === 0) {
      throw new Error("Assigned user is not a member of this organization");
    }

    const result = await client.query(
      `UPDATE tasks
       SET assigned_to = $1,
           updated_at = NOW(),
           version = version + 1
       WHERE organization_id = $2 AND id = $3
       RETURNING id`,
      [action.userId, event.organizationId, event.taskId]
    );

    if (result.rowCount === 0) {
      throw new Error("Task not found for assignment");
    }

    return;
  }

  if (action.type === "SEND_NOTIFICATION") {
    if (!action.message || !action.message.trim()) {
      throw new Error("Notification message is required");
    }

    const taskResult = await client.query(
      `SELECT assigned_to, created_by
       FROM tasks
       WHERE organization_id = $1 AND id = $2`,
      [event.organizationId, event.taskId]
    );

    if (taskResult.rowCount === 0) {
      throw new Error("Task not found for notification");
    }

    const task = taskResult.rows[0];

    const recipientMembershipId =
      task.assigned_to || task.created_by;

    const notificationTitle =
      action.title?.trim() || "WorkSphere notification";

    const notificationMessage = action.message.trim();

    const notificationResult = await client.query(
      `INSERT INTO notifications
        (organization_id, recipient_membership_id, type,
         title, message, entity_type, entity_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, type, title, message, entity_type,
                 entity_id, is_read, read_at, created_at`,
      [
        event.organizationId,
        recipientMembershipId,
        "WORKFLOW",
        notificationTitle,
        notificationMessage,
        "TASK",
        event.taskId,
      ]
    );

    pendingNotifications.push({
      organizationId: event.organizationId,
      recipientMembershipId,
      title: notificationTitle,
      message: notificationMessage,
      notification: notificationResult.rows[0],
    });

    return;
  }

  throw new Error("Unsupported workflow action");
}

export async function processWorkflowEvent(
  event: WorkflowEvent
): Promise<void> {
  const client = await pool.connect();
  const pendingNotifications: PendingNotification[] = [];

  try {
    await client.query("BEGIN");

    const rulesResult = await client.query(
      `SELECT id, conditions, actions
       FROM workflow_rules
       WHERE organization_id = $1
         AND trigger_event = $2
         AND is_active = TRUE
       ORDER BY created_at ASC`,
      [event.organizationId, event.eventType]
    );

    for (const rule of rulesResult.rows) {
      const conditions = (rule.conditions || []) as WorkflowCondition[];
      const actions = (rule.actions || []) as WorkflowAction[];

      if (!matchesConditions(conditions, event)) {
        continue;
      }

      const executionResult = await client.query(
        `INSERT INTO workflow_executions
          (organization_id, workflow_rule_id, event_key, event_type,
           entity_id, status, attempts, started_at)
         VALUES ($1, $2, $3, $4, $5, 'PROCESSING', 1, NOW())
         ON CONFLICT (organization_id, workflow_rule_id, event_key)
         DO NOTHING
         RETURNING id`,
        [
          event.organizationId,
          rule.id,
          event.eventKey,
          event.eventType,
          event.taskId,
        ]
      );

      if (executionResult.rowCount === 0) {
        continue;
      }

      for (const action of actions) {
        await executeAction(
          client,
          action,
          event,
          pendingNotifications
        );
      }

      await client.query(
        `UPDATE workflow_executions
         SET status = 'COMPLETED',
             completed_at = NOW()
         WHERE id = $1`,
        [executionResult.rows[0].id]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  // Deliver notifications only after the transaction has committed.
  for (const item of pendingNotifications) {
    try {
      emitMembershipEvent(
        item.recipientMembershipId,
        "notification:new",
        {
          notification: item.notification,
        }
      );
    } catch (error) {
      console.error(
        "Workflow notification real-time delivery error:",
        error instanceof Error ? error.message : error
      );
    }

    // Email failure must not undo the committed workflow notification.
    try {
      await sendMembershipNotificationEmail(
        item.organizationId,
        item.recipientMembershipId,
        item.title,
        item.message
      );
    } catch (error) {
      console.error(
        "Workflow notification email delivery error:",
        error instanceof Error ? error.message : error
      );
    }
  }
}
