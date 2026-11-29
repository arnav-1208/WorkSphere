
import { Request, Response } from "express";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";
import path from "path";
import { unlink } from "fs/promises";

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads");

// GET /api/attachments/task/:taskId
export async function getTaskAttachments(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { taskId } = req.params;

    if (!isUuid(taskId)) {
      res.status(400).json({ success: false, message: "Invalid task ID" });
      return;
    }

    const result = await pool.query(
      `SELECT id, task_id, uploaded_by, file_name,
              file_type, file_size, created_at
       FROM task_attachments
       WHERE organization_id = $1 AND task_id = $2
       ORDER BY created_at DESC`,
      [req.auth.organizationId, taskId]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      attachments: result.rows,
    });
  } catch (error) {
    console.error("Get attachments error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch attachments" });
  }
}

// POST /api/attachments/task/:taskId
export async function uploadTaskAttachment(
  req: Request,
  res: Response
): Promise<void> {
  let savedFilePath: string | null = null;

  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { taskId } = req.params;

    if (!isUuid(taskId)) {
      res.status(400).json({ success: false, message: "Invalid task ID" });
      return;
    }

    if (!req.file) {
      res.status(400).json({ success: false, message: "Please select a file" });
      return;
    }

    savedFilePath = path.join(UPLOAD_DIR, req.file.filename);

    const task = await pool.query(
      `SELECT id FROM tasks
       WHERE id = $1 AND organization_id = $2`,
      [taskId, req.auth.organizationId]
    );

    if (task.rows.length === 0) {
      await unlink(savedFilePath).catch(() => undefined);
      res.status(404).json({ success: false, message: "Task not found" });
      return;
    }

    const safeFileName = path.basename(req.file.originalname)
      .replace(/[^\w.\- ]/g, "_")
      .slice(0, 180) || "attachment";

    const result = await pool.query(
      `INSERT INTO task_attachments
       (organization_id, task_id, uploaded_by, file_name,
        file_type, file_size, storage_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, task_id, uploaded_by, file_name,
                 file_type, file_size, created_at`,
      [
        req.auth.organizationId,
        taskId,
        req.auth.membershipId,
        safeFileName,
        req.file.mimetype,
        req.file.size,
        req.file.filename,
      ]
    );

    const attachment = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "ATTACHMENT",
      entityId: attachment.id,
      action: "ATTACHMENT_UPLOADED",
      details: { taskId, fileName: safeFileName },
    });

    res.status(201).json({
      success: true,
      message: "File uploaded successfully",
      attachment,
    });
  } catch (error) {
    if (savedFilePath) {
      await unlink(savedFilePath).catch(() => undefined);
    }

    console.error("Upload attachment error:", error);
    res.status(500).json({ success: false, message: "Failed to upload attachment" });
  }
}

// GET /api/attachments/:id/download
export async function downloadAttachment(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { id } = req.params;

    if (!isUuid(id)) {
      res.status(400).json({ success: false, message: "Invalid attachment ID" });
      return;
    }

    const result = await pool.query(
      `SELECT file_name, storage_key
       FROM task_attachments
       WHERE id = $1 AND organization_id = $2`,
      [id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Attachment not found" });
      return;
    }

    const attachment = result.rows[0];
    const storageKey = attachment.storage_key;

    // Only server-generated filenames are accepted.
    if (
      typeof storageKey !== "string" ||
      path.basename(storageKey) !== storageKey
    ) {
      res.status(400).json({ success: false, message: "Invalid stored file reference" });
      return;
    }

    const filePath = path.join(UPLOAD_DIR, storageKey);

    res.download(filePath, attachment.file_name, (error) => {
      if (error) {
        console.error("Download attachment error:", error);
        if (!res.headersSent) {
          res.status(404).json({ success: false, message: "File not found" });
        }
      }
    });
  } catch (error) {
    console.error("Download attachment error:", error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: "Failed to download attachment" });
    }
  }
}

// DELETE /api/attachments/:id
export async function deleteAttachment(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { id } = req.params;

    if (!isUuid(id)) {
      res.status(400).json({ success: false, message: "Invalid attachment ID" });
      return;
    }

    const result = await pool.query(
      `DELETE FROM task_attachments
       WHERE id = $1
         AND organization_id = $2
         AND uploaded_by = $3
       RETURNING id, task_id, file_name, storage_key`,
      [id, req.auth.organizationId, req.auth.membershipId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Attachment not found or you are not authorized to delete it",
      });
      return;
    }

    const attachment = result.rows[0];

    const storageKey = attachment.storage_key;
    if (
      typeof storageKey === "string" &&
      path.basename(storageKey) === storageKey
    ) {
      await unlink(path.join(UPLOAD_DIR, storageKey)).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") {
          console.error("Physical attachment deletion failed:", error);
        }
      });
    }

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "ATTACHMENT",
      entityId: attachment.id,
      action: "ATTACHMENT_DELETED",
      details: {
        taskId: attachment.task_id,
        fileName: attachment.file_name,
      },
    });

    res.status(200).json({
      success: true,
      message: "Attachment deleted successfully",
    });
  } catch (error) {
    console.error("Delete attachment error:", error);
    res.status(500).json({ success: false, message: "Failed to delete attachment" });
  }
}
