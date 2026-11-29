
import { Router } from "express";
import { authenticateToken } from "../middleware/authMiddleware";

import {
  getMilestones,
  getMilestoneById,
  createMilestone,
  updateMilestone,
  deleteMilestone,
} from "../controllers/milestonesController";

const router = Router();

router.use(authenticateToken);

router.get("/", getMilestones);
router.get("/:id", getMilestoneById);
router.post("/", createMilestone);
router.patch("/:id", updateMilestone);
router.delete("/:id", deleteMilestone);

export default router;
