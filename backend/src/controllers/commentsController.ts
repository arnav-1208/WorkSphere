
import { Request, Response } from "express";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";
import { emitOrganizationEvent } from "../realtime/realtimeService";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isValidUUID = (value: unknown): value is string =>
  typeof value === "string" && UUID_REGEX.test(value);

const isValidComment = (content: unknown): content is string =>
  typeof content === "string" &&
  content.trim().length >= 1 &&
  content.trim().length <= 5000;

const commentFields = `
  id,
  task_id AS "taskId",
  author_membership_id AS "authorMembershipId",
  content,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

// Real-time delivery must not fail an already completed database operation.
function emitCommentEvent(
  organizationId: string,
  event: string,
  data: Record<string, unknown>
): void {
  try {
    emitOrganizationEvent(organizationId, event, data);
  } catch (error) {
    console.error(
      "Comment real-time delivery error:",
      error instanceof Error ? error.message : error
    );
  }
}

// GET /api/comments?taskId=UUID
export const getComments = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const taskId = req.query.taskId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidUUID(taskId)) {
      return res.status(400).json({
        success: false,
        message: "A valid taskId is required",
      });
    }

    const result = await pool.query(
      `SELECT ${commentFields}
       FROM task_comments
       WHERE organization_id = $1
         AND task_id = $2
       ORDER BY created_at ASC`,
      [organizationId, taskId]
    );

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      comments: result.rows,
    });
  } catch (error) {
    console.error("Get comments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch comments",
    });
  }
};

// POST /api/comments
export const createComment = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const { taskId, content } = req.body;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidUUID(taskId)) {
      return res.status(400).json({
        success: false,
        message: "A valid taskId is required",
      });
    }

    if (!isValidComment(content)) {
      return res.status(400).json({
        success: false,
        message: "Comment must contain 1 to 5000 characters",
      });
    }

    const task = await pool.query(
      `SELECT id
       FROM tasks
       WHERE id = $1
         AND organization_id = $2`,
      [taskId, organizationId]
    );

    if (task.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const result = await pool.query(
      `INSERT INTO task_comments (
         organization_id,
         task_id,
         author_membership_id,
         content
       )
       VALUES ($1, $2, $3, $4)
       RETURNING ${commentFields}`,
      [organizationId, taskId, membershipId, content.trim()]
    );

    const comment = result.rows[0];

    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "COMMENT",
      entityId: comment.id,
      action: "COMMENT_CREATED",
      details: {
        taskId: comment.taskId,
        contentLength: comment.content.length,
      },
    });

    emitCommentEvent(organizationId, "comment:created", {
      comment,
      taskId: comment.taskId,
      actorMembershipId: membershipId,
    });

    return res.status(201).json({
      success: true,
      message: "Comment created successfully",
      comment,
    });
  } catch (error) {
    console.error("Create comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create comment",
    });
  }
};

// PATCH /api/comments/:id
export const updateComment = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const { id } = req.params;
    const { content } = req.body;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidUUID(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID",
      });
    }

    if (!isValidComment(content)) {
      return res.status(400).json({
        success: false,
        message: "Comment must contain 1 to 5000 characters",
      });
    }

    const previousResult = await pool.query(
      `SELECT id, task_id, content
       FROM task_comments
       WHERE id = $1
         AND organization_id = $2
         AND author_membership_id = $3`,
      [id, organizationId, membershipId]
    );

    if (previousResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found or you are not its author",
      });
    }

    const previousComment = previousResult.rows[0];

    const result = await pool.query(
      `UPDATE task_comments
       SET content = $1,
           updated_at = NOW()
       WHERE id = $2
         AND organization_id = $3
         AND author_membership_id = $4
       RETURNING ${commentFields}`,
      [content.trim(), id, organizationId, membershipId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found or you are not its author",
      });
    }

    const updatedComment = result.rows[0];

    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "COMMENT",
      entityId: updatedComment.id,
      action: "COMMENT_UPDATED",
      details: {
        taskId: updatedComment.taskId,
        previousContentLength: previousComment.content.length,
        updatedContentLength: updatedComment.content.length,
      },
    });

    emitCommentEvent(organizationId, "comment:updated", {
      comment: updatedComment,
      taskId: updatedComment.taskId,
      actorMembershipId: membershipId,
    });

    return res.status(200).json({
      success: true,
      message: "Comment updated successfully",
      comment: updatedComment,
    });
  } catch (error) {
    console.error("Update comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update comment",
    });
  }
};

// DELETE /api/comments/:id
export const deleteComment = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const { id } = req.params;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (!isValidUUID(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID",
      });
    }

    const result = await pool.query(
      `DELETE FROM task_comments
       WHERE id = $1
         AND organization_id = $2
         AND author_membership_id = $3
       RETURNING id, task_id, content`,
      [id, organizationId, membershipId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found or you are not its author",
      });
    }

    const deletedComment = result.rows[0];

    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "COMMENT",
      entityId: deletedComment.id,
      action: "COMMENT_DELETED",
      details: {
        taskId: deletedComment.task_id,
        contentLength: deletedComment.content.length,
      },
    });

    emitCommentEvent(organizationId, "comment:deleted", {
      commentId: deletedComment.id,
      taskId: deletedComment.task_id,
      actorMembershipId: membershipId,
    });

    return res.status(200).json({
      success: true,
      message: "Comment deleted successfully",
    });
  } catch (error) {
    console.error("Delete comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete comment",
    });
  }
};
