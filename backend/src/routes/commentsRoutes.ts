
import { Router } from "express";

import {
  getComments,
  createComment,
  updateComment,
  deleteComment,
} from "../controllers/commentsController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// All comment routes require authentication
router.use(authenticateToken);

// Get all comments for a task
router.get("/", getComments);

// Create a comment
router.post("/", createComment);

// Update a comment
router.patch("/:id", updateComment);

// Delete a comment
router.delete("/:id", deleteComment);

export default router;
