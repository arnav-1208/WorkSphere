
import { Router } from "express";
import { authenticateToken } from "../middleware/authMiddleware";

import {
  createSubtask,
  getSubtasks,
  updateSubtask,
  deleteSubtask,
} from "../controllers/subtasksController";

const router = Router();

// All subtask routes require authentication
router.use(authenticateToken);

// Get all subtasks of a task
router.get("/tasks/:taskId", getSubtasks);

// Create a subtask
router.post("/", createSubtask);

// Update a subtask
router.patch("/:id", updateSubtask);

// Delete a subtask
router.delete("/:id", deleteSubtask);

export default router;
