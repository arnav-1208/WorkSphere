
import { Router } from "express";

import {
  createInvitation,
  getInvitations,
  acceptInvitation,
  revokeInvitation,
} from "../controllers/invitationsController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// Public route: accept invitation using token
router.post("/accept", acceptInvitation);

// Protected routes
router.use(authenticateToken);

// Create invitation
router.post("/", createInvitation);

// Get organization invitations
router.get("/", getInvitations);

// Revoke pending invitation
router.delete("/:id", revokeInvitation);

export default router;
