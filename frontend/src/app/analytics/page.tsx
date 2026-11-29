
"use client";

import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";

type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

interface TaskRecord {
  id: string;
  project_id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigned_to: string | null;
  due_date: string | null;
}

interface ProjectRecord {
  id: string;
  name: string;
  status: string;
}

interface MemberRecord {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  role: string;
}

interface ApiResponse<T> {
  success: boolean;
  count?: number;
  tasks?: T[];
  projects?: T[];
  members?: T[];
}

interface AnalyticsSummary {
  total_projects: number;
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  completion_rate: number;
}

interface AnalyticsSummaryResponse {
  success: boolean;
  data: AnalyticsSummary;
}

const statusLabels: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  DONE: "Completed",
};

const statusColors: Record<TaskStatus, string> = {
  TODO: "bg-gray-400",
  IN_PROGRESS: "bg-blue-500",
  IN_REVIEW: "bg-amber-500",
  DONE: "bg-green-500",
};

export default function AnalyticsPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAnalytics() {
    setLoading(true);
    setError("");

    try {
      const [taskResponse, projectResponse, memberResponse] =
        await Promise.all([
          apiRequest<ApiResponse<TaskRecord>>("/tasks"),
          apiRequest<ApiResponse<ProjectRecord>>("/projects"),
          apiRequest<ApiResponse<MemberRecord>>("/organizations/members"),
        ]);

      setTasks(taskResponse.tasks || []);
      setProjects(projectResponse.projects || []);
      setMembers(memberResponse.members || []);

      // FastAPI analytics summary
      try {
        const summaryResponse =
          await apiRequest<AnalyticsSummaryResponse>(
            "/analytics/summary"
          );

        setSummary(summaryResponse.data);
      } catch (summaryError) {
        console.warn(
          "Analytics service unavailable. Using local calculations."
        );
        setSummary(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load analytics data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalytics();
  }, []);

  // Local calculations are used as fallback.
  const localCompletedTasks = tasks.filter(
    (task) => task.status === "DONE"
  ).length;

  const completedTasks =
    summary?.completed_tasks ?? localCompletedTasks;

  const inProgressTasks = tasks.filter(
    (task) => task.status === "IN_PROGRESS"
  ).length;

  const reviewTasks = tasks.filter(
    (task) => task.status === "IN_REVIEW"
  ).length;

  const todoTasks = tasks.filter(
    (task) => task.status === "TODO"
  ).length;

  const totalTasks = summary?.total_tasks ?? tasks.length;
  const totalProjects = summary?.total_projects ?? projects.length;

  const completionRate =
    summary?.completion_rate ??
    (tasks.length > 0
      ? Math.round((localCompletedTasks / tasks.length) * 100)
      : 0);

  const pendingTasks =
    summary?.pending_tasks ?? Math.max(tasks.length - localCompletedTasks, 0);

  const priorityCounts = {
    LOW: tasks.filter((task) => task.priority === "LOW").length,
    MEDIUM: tasks.filter((task) => task.priority === "MEDIUM").length,
    HIGH: tasks.filter((task) => task.priority === "HIGH").length,
    URGENT: tasks.filter((task) => task.priority === "URGENT").length,
  };

  const statusCounts: Record<TaskStatus, number> = {
    TODO: todoTasks,
    IN_PROGRESS: inProgressTasks,
    IN_REVIEW: reviewTasks,
    DONE: localCompletedTasks,
  };

  const memberPerformance = useMemo(() => {
    return members
      .map((member) => {
        const assignedTasks = tasks.filter(
          (task) => task.assigned_to === member.membershipId
        );

        const completed = assignedTasks.filter(
          (task) => task.status === "DONE"
        ).length;

        const rate =
          assignedTasks.length > 0
            ? Math.round((completed / assignedTasks.length) * 100)
            : 0;

        return {
          ...member,
          totalTasks: assignedTasks.length,
          completedTasks: completed,
          completionRate: rate,
        };
      })
      .filter((member) => member.totalTasks > 0)
      .sort((a, b) => b.completedTasks - a.completedTasks);
  }, [members, tasks]);

  const projectPerformance = useMemo(() => {
    return projects.map((project) => {
      const projectTasks = tasks.filter(
        (task) => task.project_id === project.id
      );

      const completed = projectTasks.filter(
        (task) => task.status === "DONE"
      ).length;

      const progress =
        projectTasks.length > 0
          ? Math.round((completed / projectTasks.length) * 100)
          : 0;

      return {
        ...project,
        totalTasks: projectTasks.length,
        completedTasks: completed,
        progress,
      };
    });
  }, [projects, tasks]);

  const overdueTasks = tasks.filter((task) => {
    if (!task.due_date || task.status === "DONE") return false;

    const dueDate = new Date(task.due_date);
    const today = new Date();

    dueDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);

    return dueDate < today;
  }).length;

  const metrics = [
    {
      label: "Total Projects",
      value: totalProjects,
      description: "Projects in your organization",
      color: "text-blue-600",
      background: "bg-blue-50",
    },
    {
      label: "Total Tasks",
      value: totalTasks,
      description: "All recorded tasks",
      color: "text-indigo-600",
      background: "bg-indigo-50",
    },
    {
      label: "Completed Tasks",
      value: completedTasks,
      description: "Successfully completed",
      color: "text-green-600",
      background: "bg-green-50",
    },
    {
      label: "Overdue Tasks",
      value: overdueTasks,
      description: "Past due and not completed",
      color: "text-red-600",
      background: "bg-red-50",
    },
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <div className="p-10 text-center text-sm text-gray-500">
          Loading analytics...
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Analytics Dashboard
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Organization performance and project insights.
            </p>
          </div>

          <button
            onClick={loadAnalytics}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Refresh Data
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Summary Metrics */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div
                className={`mb-4 flex h-10 w-10 items-center justify-center rounded-lg ${metric.background}`}
              >
                <span className={`text-lg font-bold ${metric.color}`}>
                  {metric.value}
                </span>
              </div>

              <p className="text-sm text-gray-500">{metric.label}</p>
              <p className="mt-1 text-2xl font-bold text-gray-900">
                {metric.value}
              </p>
              <p className="mt-1 text-xs text-gray-400">
                {metric.description}
              </p>
            </div>
          ))}
        </div>

        {/* Completion and Status */}
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-gray-900">
              Task Completion Rate
            </h2>

            <div className="mt-6 flex items-center gap-6">
              <div
                className="relative flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#16a34a ${completionRate}%, #e5e7eb 0)`,
                }}
              >
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white">
                  <span className="text-2xl font-bold text-gray-900">
                    {completionRate}%
                  </span>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                <p className="text-gray-600">
                  <span className="font-semibold text-gray-900">
                    {completedTasks}
                  </span>{" "}
                  tasks completed
                </p>

                <p className="text-gray-600">
                  <span className="font-semibold text-gray-900">
                    {pendingTasks}
                  </span>{" "}
                  tasks remaining
                </p>

                <p className="text-xs text-gray-400">
                  Calculated from current task data.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-gray-900">
              Tasks by Status
            </h2>

            <div className="mt-5 space-y-5">
              {(Object.keys(statusCounts) as TaskStatus[]).map((status) => {
                const count = statusCounts[status];
                const percentage =
                  tasks.length > 0 ? (count / tasks.length) * 100 : 0;

                return (
                  <div key={status}>
                    <div className="mb-2 flex justify-between text-sm">
                      <span className="text-gray-600">
                        {statusLabels[status]}
                      </span>
                      <span className="font-semibold text-gray-900">
                        {count}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className={`h-full rounded-full ${statusColors[status]}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Priority */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-gray-900">
            Tasks by Priority
          </h2>

          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(
              Object.entries(priorityCounts) as [string, number][]
            ).map(([priority, count]) => (
              <div
                key={priority}
                className="rounded-lg bg-gray-50 p-4"
              >
                <p className="text-xs font-medium text-gray-500">
                  {priority}
                </p>
                <p className="mt-2 text-2xl font-bold text-gray-900">
                  {count}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Project Performance */}
        <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900">
              Project Performance
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Completion is calculated using completed tasks per project.
            </p>
          </div>

          {projectPerformance.length === 0 ? (
            <p className="p-8 text-center text-sm text-gray-500">
              No project data available.
            </p>
          ) : (
            <div className="divide-y divide-gray-100">
              {projectPerformance.map((project) => (
                <div key={project.id} className="space-y-3 p-5">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row">
                    <div>
                      <p className="font-medium text-gray-900">
                        {project.name}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {project.completedTasks} of {project.totalTasks} tasks completed
                      </p>
                    </div>

                    <span className="text-sm font-semibold text-gray-700">
                      {project.progress}%
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Member Performance */}
        <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 p-5">
            <h2 className="font-semibold text-gray-900">
              Member Performance
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Based on tasks assigned and completed.
            </p>
          </div>

          {memberPerformance.length === 0 ? (
            <p className="p-8 text-center text-sm text-gray-500">
              No assigned task data available yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Assigned Tasks</th>
                    <th className="px-5 py-3">Completed</th>
                    <th className="px-5 py-3">Completion Rate</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {memberPerformance.map((member) => (
                    <tr key={member.membershipId}>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">
                          {member.fullName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {member.email}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {member.role}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {member.totalTasks}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {member.completedTasks}
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-semibold text-green-700">
                          {member.completionRate}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="text-xs text-gray-400">
          Analytics are calculated from current organization task,
          project and membership data. Summary metrics use the
          Python analytics service when available.
        </p>
      </div>
    </DashboardLayout>
  );
}
