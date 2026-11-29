
import { Router } from "express";

import {
  getOrganization,
  updateOrganization,
  getOrganizationMembers,
  updateMemberRole,
} from "../controllers/organizationsController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// All organization routes require authentication
router.use(authenticateToken);

// Get current organization
router.get("/me", getOrganization);

// Update organization details
router.patch("/me", updateOrganization);

// Get organization members
router.get("/members", getOrganizationMembers);

// Update a member's role
router.patch(
  "/members/:membershipId/role",
  updateMemberRole
);

export default router;
