
"use client";

import { useEffect } from "react";
import { getSocket, connectSocket } from "@/lib/socket";

// Task
export interface RealtimeTask {
  id: string;
  title: string;
  status: string;
  priority: string;
  assigned_to: string | null;
}

// Project
export interface RealtimeProject {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  status: string;
  priority: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// Milestone
export interface RealtimeMilestone {
  id: string;
  organization_id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "ON_HOLD";
  due_date: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// Subtask
export interface RealtimeSubtask {
  id: string;
  organization_id: string;
  task_id: string;
  title: string;
  description: string | null;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  assigned_to: string | null;
  due_date: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// Activity Log
export interface RealtimeActivity {
  id: string;
  actorMembershipId: string;
  entityType: string;
  entityId: string;
  action: string;
  details: Record<string, unknown>;
  createdAt: string;
}

// Event Payloads
interface TaskEventPayload {
  task?: RealtimeTask;
  taskId?: string;
}

interface ProjectEventPayload {
  project?: RealtimeProject;
  projectId?: string;
}

interface MilestoneEventPayload {
  milestone?: RealtimeMilestone;
  milestoneId?: string;
  projectId?: string;
  actorMembershipId?: string;
}

interface SubtaskEventPayload {
  subtask?: RealtimeSubtask;
  subtaskId?: string;
  taskId?: string;
  actorMembershipId?: string;
}

interface ActivityEventPayload {
  activity?: RealtimeActivity;
}

// Hook Options
interface UseRealtimeOptions {
  onTaskCreated?: (task: RealtimeTask) => void;
  onTaskUpdated?: (task: RealtimeTask) => void;
  onTaskDeleted?: (taskId: string) => void;
  onTaskAssigned?: (task: RealtimeTask) => void;

  onProjectCreated?: (project: RealtimeProject) => void;
  onProjectUpdated?: (project: RealtimeProject) => void;
  onProjectDeleted?: (projectId: string) => void;

  onMilestoneCreated?: (milestone: RealtimeMilestone) => void;
  onMilestoneUpdated?: (milestone: RealtimeMilestone) => void;
  onMilestoneDeleted?: (milestoneId: string) => void;

  onSubtaskCreated?: (subtask: RealtimeSubtask) => void;
  onSubtaskUpdated?: (subtask: RealtimeSubtask) => void;
  onSubtaskDeleted?: (subtaskId: string, taskId?: string) => void;

  onActivityCreated?: (activity: RealtimeActivity) => void;
}

export function useRealtime(options: UseRealtimeOptions): void {
  const {
    onTaskCreated,
    onTaskUpdated,
    onTaskDeleted,
    onTaskAssigned,

    onProjectCreated,
    onProjectUpdated,
    onProjectDeleted,

    onMilestoneCreated,
    onMilestoneUpdated,
    onMilestoneDeleted,

    onSubtaskCreated,
    onSubtaskUpdated,
    onSubtaskDeleted,

    onActivityCreated,
  } = options;

  useEffect(() => {
    const token = sessionStorage.getItem("worksphere_token");

    if (!token) return;

    const socket = getSocket() ?? connectSocket(token);

    // Task Events
    const handleTaskCreated = (payload: TaskEventPayload) => {
      if (payload.task) onTaskCreated?.(payload.task);
    };

    const handleTaskUpdated = (payload: TaskEventPayload) => {
      if (payload.task) onTaskUpdated?.(payload.task);
    };

    const handleTaskDeleted = (payload: TaskEventPayload) => {
      if (payload.taskId) onTaskDeleted?.(payload.taskId);
    };

    const handleTaskAssigned = (payload: TaskEventPayload) => {
      if (payload.task) onTaskAssigned?.(payload.task);
    };

    // Project Events
    const handleProjectCreated = (payload: ProjectEventPayload) => {
      if (payload.project) onProjectCreated?.(payload.project);
    };

    const handleProjectUpdated = (payload: ProjectEventPayload) => {
      if (payload.project) onProjectUpdated?.(payload.project);
    };

    const handleProjectDeleted = (payload: ProjectEventPayload) => {
      if (payload.projectId) onProjectDeleted?.(payload.projectId);
    };

    // Milestone Events
    const handleMilestoneCreated = (payload: MilestoneEventPayload) => {
      if (payload.milestone) onMilestoneCreated?.(payload.milestone);
    };

    const handleMilestoneUpdated = (payload: MilestoneEventPayload) => {
      if (payload.milestone) onMilestoneUpdated?.(payload.milestone);
    };

    const handleMilestoneDeleted = (payload: MilestoneEventPayload) => {
      if (payload.milestoneId) {
        onMilestoneDeleted?.(payload.milestoneId);
      }
    };

    // Subtask Events
    const handleSubtaskCreated = (payload: SubtaskEventPayload) => {
      if (payload.subtask) onSubtaskCreated?.(payload.subtask);
    };

    const handleSubtaskUpdated = (payload: SubtaskEventPayload) => {
      if (payload.subtask) onSubtaskUpdated?.(payload.subtask);
    };

    const handleSubtaskDeleted = (payload: SubtaskEventPayload) => {
      if (payload.subtaskId) {
        onSubtaskDeleted?.(payload.subtaskId, payload.taskId);
      }
    };

    // Activity Log Events
    const handleActivityCreated = (payload: ActivityEventPayload) => {
      if (payload.activity) {
        onActivityCreated?.(payload.activity);
      }
    };

    // Register Task Listeners
    socket.on("task:created", handleTaskCreated);
    socket.on("task:updated", handleTaskUpdated);
    socket.on("task:deleted", handleTaskDeleted);
    socket.on("task:assigned", handleTaskAssigned);

    // Register Project Listeners
    socket.on("project:created", handleProjectCreated);
    socket.on("project:updated", handleProjectUpdated);
    socket.on("project:deleted", handleProjectDeleted);

    // Register Milestone Listeners
    socket.on("milestone:created", handleMilestoneCreated);
    socket.on("milestone:updated", handleMilestoneUpdated);
    socket.on("milestone:deleted", handleMilestoneDeleted);

    // Register Subtask Listeners
    socket.on("subtask:created", handleSubtaskCreated);
    socket.on("subtask:updated", handleSubtaskUpdated);
    socket.on("subtask:deleted", handleSubtaskDeleted);

    // Register Activity Listener
    socket.on("activity:created", handleActivityCreated);

    // Cleanup Listeners
    return () => {
      socket.off("task:created", handleTaskCreated);
      socket.off("task:updated", handleTaskUpdated);
      socket.off("task:deleted", handleTaskDeleted);
      socket.off("task:assigned", handleTaskAssigned);

      socket.off("project:created", handleProjectCreated);
      socket.off("project:updated", handleProjectUpdated);
      socket.off("project:deleted", handleProjectDeleted);

      socket.off("milestone:created", handleMilestoneCreated);
      socket.off("milestone:updated", handleMilestoneUpdated);
      socket.off("milestone:deleted", handleMilestoneDeleted);

      socket.off("subtask:created", handleSubtaskCreated);
      socket.off("subtask:updated", handleSubtaskUpdated);
      socket.off("subtask:deleted", handleSubtaskDeleted);

      socket.off("activity:created", handleActivityCreated);
    };
  }, [
    onTaskCreated,
    onTaskUpdated,
    onTaskDeleted,
    onTaskAssigned,

    onProjectCreated,
    onProjectUpdated,
    onProjectDeleted,

    onMilestoneCreated,
    onMilestoneUpdated,
    onMilestoneDeleted,

    onSubtaskCreated,
    onSubtaskUpdated,
    onSubtaskDeleted,

    onActivityCreated,
  ]);
}
