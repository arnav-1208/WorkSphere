
import { Router, RequestHandler } from "express";
import multer from "multer";
import path from "path";
import { mkdirSync } from "fs";
import { randomUUID } from "crypto";

import {
  getTaskAttachments,
  uploadTaskAttachment,
  downloadAttachment,
  deleteAttachment,
} from "../controllers/attachmentsController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

const UPLOAD_DIR = path.resolve(process.cwd(), "uploads");

mkdirSync(UPLOAD_DIR, { recursive: true });

const allowedTypes: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".txt": "text/plain",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, UPLOAD_DIR);
  },
  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${randomUUID()}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const expectedMime = allowedTypes[extension];

    if (!expectedMime || file.mimetype !== expectedMime) {
      callback(new Error("Unsupported file type or mismatched file extension"));
      return;
    }

    callback(null, true);
  },
});

const handleAttachmentUpload: RequestHandler = (req, res, next) => {
  upload.single("file")(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError) {
      const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      res.status(status).json({
        success: false,
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "File size cannot exceed 10 MB"
            : error.message,
      });
      return;
    }

    res.status(400).json({
      success: false,
      message: error instanceof Error ? error.message : "File upload failed",
    });
  });
};

router.use(authenticateToken);

router.get("/task/:taskId", getTaskAttachments);
router.post("/task/:taskId", handleAttachmentUpload, uploadTaskAttachment);

router.get("/:id/download", downloadAttachment);
router.delete("/:id", deleteAttachment);

export default router;
