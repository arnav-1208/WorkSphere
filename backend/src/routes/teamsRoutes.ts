
import { Router } from "express";
import { authenticateToken } from "../middleware/authMiddleware";

import {
  createTeam,
  getTeams,
  getTeamById,
  updateTeam,
  deleteTeam,
  addTeamMember,
  removeTeamMember,
} from "../controllers/teamsController";

const router = Router();

// All team routes require authentication
router.use(authenticateToken);

// Team CRUD
router.get("/", getTeams);
router.get("/:id", getTeamById);
router.post("/", createTeam);
router.patch("/:id", updateTeam);
router.delete("/:id", deleteTeam);

// Team member management
router.post("/:id/members", addTeamMember);
router.delete("/:id/members/:membershipId", removeTeamMember);

export default router;
