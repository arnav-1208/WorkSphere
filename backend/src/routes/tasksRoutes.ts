
import { Router } from "express";
import { authenticateToken } from "../middleware/authMiddleware";

import {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  deleteTask,
} from "../controllers/tasksController";

const router = Router();

// All task routes require authentication
router.use(authenticateToken);

// Get all tasks
router.get("/", getTasks);

// Get a single task
router.get("/:id", getTaskById);

// Create task
router.post("/", createTask);

// Update task
router.patch("/:id", updateTask);

// Delete task
router.delete("/:id", deleteTask);

export default router;
