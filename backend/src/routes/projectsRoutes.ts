
import { Router } from "express";
import { authenticateToken } from "../middleware/authMiddleware";

import {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  deleteProject,
} from "../controllers/projectsController";

const router = Router();

// All project routes require authentication
router.use(authenticateToken);

router.get("/", getProjects);
router.get("/:id", getProjectById);
router.post("/", createProject);
router.patch("/:id", updateProject);
router.delete("/:id", deleteProject);

export default router;
