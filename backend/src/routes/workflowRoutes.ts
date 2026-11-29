
import { Router } from "express";

import {
  getWorkflowRules,
  createWorkflowRule,
  updateWorkflowRule,
  deleteWorkflowRule,
} from "../controllers/workflowController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// All workflow routes require authentication
router.use(authenticateToken);

// Get all workflow rules
router.get("/", getWorkflowRules);

// Create a workflow rule
router.post("/", createWorkflowRule);

// Update a workflow rule
router.patch("/:id", updateWorkflowRule);

// Delete a workflow rule
router.delete("/:id", deleteWorkflowRule);

export default router;
