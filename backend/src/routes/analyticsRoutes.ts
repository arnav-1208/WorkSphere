
import { Router } from "express";
import { authenticateToken } from "../middleware/authMiddleware";
import { getAnalyticsSummary } from "../controllers/analyticsController";

const router = Router();

router.use(authenticateToken);

router.get("/summary", getAnalyticsSummary);

export default router;
