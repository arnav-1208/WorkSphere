
import { Router } from "express";

import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getUnreadNotificationCount,
} from "../controllers/notificationsController";

import { authenticateToken } from "../middleware/authMiddleware";

const router = Router();

// All notification routes require authentication.
router.use(authenticateToken);

// Get logged-in user's notifications.
router.get("/", getNotifications);

// Get unread notification count.
router.get("/unread-count", getUnreadNotificationCount);

// Mark all notifications as read.
router.patch("/read-all", markAllNotificationsAsRead);

// Mark one notification as read.
router.patch("/:id/read", markNotificationAsRead);

export default router;
