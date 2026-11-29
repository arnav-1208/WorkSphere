
import { Router } from "express";

import {
  login,
  forgotPassword,
  resetPassword,
} from "../controllers/authController";

const router = Router();

// User login
router.post("/login", login);

// Request password reset email
router.post("/forgot-password", forgotPassword);

// Set a new password using reset token
router.post("/reset-password", resetPassword);

export default router;
