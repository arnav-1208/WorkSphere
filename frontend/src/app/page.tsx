
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  useRealtime,
  RealtimeTask,
} from "@/hooks/useRealtime";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

interface Task extends RealtimeTask {
  project_id: string;
  created_at: string;
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch actual organization tasks
  const loadTasks = useCallback(async () => {
    try {
      const token = sessionStorage.getItem("worksphere_token");

      if (!token) {
        setError("Please log in to view your tasks.");
        return;
      }

      const response = await fetch(`${API_URL}/tasks`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load tasks.");
      }

      setTasks(data.tasks || []);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load tasks."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  // Add or replace a task in the dashboard
  const upsertTask = useCallback((task: RealtimeTask) => {
    setTasks((current) => {
      const exists = current.some((item) => item.id === task.id);

      if (exists) {
        return current.map((item) =>
          item.id === task.id
            ? { ...item, ...task }
            : item
        );
      }

      return [
        {
          ...task,
          project_id: "",
          created_at: new Date().toISOString(),
        },
        ...current,
      ];
    });
  }, []);

  const handleTaskCreated = useCallback(
    (task: RealtimeTask) => upsertTask(task),
    [upsertTask]
  );

  const handleTaskUpdated = useCallback(
    (task: RealtimeTask) => upsertTask(task),
    [upsertTask]
  );

  const handleTaskAssigned = useCallback(
    (task: RealtimeTask) => upsertTask(task),
    [upsertTask]
  );

  const handleTaskDeleted = useCallback((taskId: string) => {
    setTasks((current) =>
      current.filter((task) => task.id !== taskId)
    );
  }, []);

  // Subscribe to real-time events
  useRealtime({
    onTaskCreated: handleTaskCreated,
    onTaskUpdated: handleTaskUpdated,
    onTaskDeleted: handleTaskDeleted,
    onTaskAssigned: handleTaskAssigned,
  });

  const completedTasks = tasks.filter(
    (task) => task.status === "DONE"
  ).length;

  const activeTasks = tasks.filter(
    (task) => task.status === "IN_PROGRESS"
  ).length;

  const statusLabel = (status: string) => {
    const labels: Record<string, string> = {
      TODO: "To Do",
      IN_PROGRESS: "In Progress",
      IN_REVIEW: "In Review",
      DONE: "Completed",
    };

    return labels[status] || status;
  };

  const statusStyle = (status: string) => {
    if (status === "DONE") {
      return "bg-emerald-50 text-emerald-700";
    }

    if (status === "IN_PROGRESS") {
      return "bg-blue-50 text-blue-700";
    }

    if (status === "IN_REVIEW") {
      return "bg-purple-50 text-purple-700";
    }

    return "bg-amber-50 text-amber-700";
  };

  const priorityStyle = (priority: string) => {
    if (priority === "URGENT") {
      return "text-red-700";
    }

    if (priority === "HIGH") {
      return "text-orange-600";
    }

    if (priority === "MEDIUM") {
      return "text-blue-600";
    }

    return "text-slate-500";
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-8">

        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-indigo-600">
              Overview
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 md:text-3xl">
              Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Welcome back! Here is what is happening in your workspace.
            </p>
          </div>

          <Link
            href="/projects"
            className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            View Projects
          </Link>
        </section>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          {[
            {
              title: "Total Tasks",
              value: tasks.length,
              color: "bg-indigo-100 text-indigo-700",
            },
            {
              title: "Active Tasks",
              value: activeTasks,
              color: "bg-blue-100 text-blue-700",
            },
            {
              title: "Completed Tasks",
              value: completedTasks,
              color: "bg-emerald-100 text-emerald-700",
            },
          ].map((stat) => (
            <div
              key={stat.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <p className="text-sm font-medium text-slate-500">
                {stat.title}
              </p>
              <p className="mt-4 text-3xl font-bold text-slate-900">
                {loading ? "..." : stat.value}
              </p>
              <span
                className={`mt-3 inline-block rounded-lg px-3 py-1 text-xs font-semibold ${stat.color}`}
              >
                Live task data
              </span>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Recent Tasks
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Live updates from your workspace
              </p>
            </div>

            <Link
              href="/projects"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all
            </Link>
          </div>

          {error && (
            <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-500">
              Loading tasks...
            </p>
          ) : tasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No tasks found. Create your first task to get started.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                    <th className="pb-3 font-semibold">Task</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 font-semibold">Priority</th>
                  </tr>
                </thead>

                <tbody>
                  {tasks.slice(0, 10).map((task) => (
                    <tr
                      key={task.id}
                      className="border-b border-slate-50 last:border-0"
                    >
                      <td className="py-4 font-semibold text-slate-800">
                        {task.title}
                      </td>

                      <td className="py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyle(task.status)}`}
                        >
                          {statusLabel(task.status)}
                        </span>
                      </td>

                      <td
                        className={`py-4 font-semibold ${priorityStyle(task.priority)}`}
                      >
                        {task.priority}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </div>
    </DashboardLayout>
  );
}
