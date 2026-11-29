
import { Router } from "express";

import {
  getActivityLogs,
  getActivityLogById,
} from "../controllers/activityLogsController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// All activity log routes require authentication
router.use(authenticateToken);

// Get activity logs with pagination and optional filters
router.get("/", getActivityLogs);

// Get a specific activity log
router.get("/:id", getActivityLogById);

export default router;
