
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createServer } from "http";

import authRoutes from "./routes/authRoutes";
import subtasksRoutes from "./routes/subtasksRoutes";
import projectsRoutes from "./routes/projectsRoutes";
import tasksRoutes from "./routes/tasksRoutes";
import teamsRoutes from "./routes/teamsRoutes";
import milestonesRoutes from "./routes/milestonesRoutes";
import commentsRoutes from "./routes/commentsRoutes";
import activityLogsRoutes from "./routes/activityLogsRoutes";
import invitationsRoutes from "./routes/invitationsRoutes";
import organizationsRoutes from "./routes/organizationsRoutes";
import workflowRoutes from "./routes/workflowRoutes";
import notificationsRoutes from "./routes/notificationsRoutes";
import attachmentsRoutes from "./routes/attachmentsRoutes";
import analyticsRoutes from "./routes/analyticsRoutes";

import { authenticateToken } from "./middleware/authMiddleware";
import { initializeSocket } from "./realtime/socket";

dotenv.config();

const app = express();
const httpServer = createServer(app);

// Initialize Socket.IO
initializeSocket(httpServer);

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true,
}));

app.use(express.json());

// Health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "WorkSphere API is running",
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/projects", projectsRoutes);
app.use("/api/tasks", tasksRoutes);
app.use("/api/teams", teamsRoutes);
app.use("/api/milestones", milestonesRoutes);
app.use("/api/comments", commentsRoutes);
app.use("/api/activity-logs", activityLogsRoutes);
app.use("/api/invitations", invitationsRoutes);
app.use("/api/organizations", organizationsRoutes);
app.use("/api/workflows", workflowRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/attachments", attachmentsRoutes);
app.use("/api/subtasks", subtasksRoutes);
app.use("/api/analytics", analyticsRoutes);

// Protected route
app.get("/api/protected", authenticateToken, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authenticated successfully",
    user: req.auth,
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// Start HTTP and Socket.IO server
const PORT = Number(process.env.PORT) || 5000;

httpServer.listen(PORT, () => {
  console.log(`WorkSphere API running on port ${PORT}`);
  console.log(`Socket.IO server running on port ${PORT}`);
});
