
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

interface Organization {
  id?: string;
  name?: string;
  slug?: string;
  createdAt?: string;
  created_at?: string;
}

interface Member {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  role: string;
  joinedAt?: string;
}

interface OrganizationResponse {
  success: boolean;
  organization?: Organization;
}

interface MembersResponse {
  success: boolean;
  members: Member[];
}

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [organization, setOrganization] =
    useState<Organization | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [orgLoading, setOrgLoading] = useState(true);
  const [orgError, setOrgError] = useState("");

  // Load organization details and members
  const loadOrganization = useCallback(async () => {
    setOrgLoading(true);
    setOrgError("");

    try {
      const token = sessionStorage.getItem("worksphere_token");

      if (!token) {
        throw new Error("Please log in to view organization details.");
      }

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [orgResponse, memberResponse] = await Promise.all([
        fetch(`${API_URL}/organizations/me`, {
          headers,
          cache: "no-store",
        }),
        fetch(`${API_URL}/organizations/members`, {
          headers,
          cache: "no-store",
        }),
      ]);

      const orgData = await orgResponse.json();
      const memberData = await memberResponse.json();

      if (!orgResponse.ok) {
        throw new Error(
          orgData.message || "Unable to load organization."
        );
      }

      if (!memberResponse.ok) {
        throw new Error(
          memberData.message || "Unable to load members."
        );
      }

      setOrganization(orgData.organization || null);
      setMembers(memberData.members || []);
    } catch (err) {
      setOrgError(
        err instanceof Error
          ? err.message
          : "Unable to load organization details."
      );
    } finally {
      setOrgLoading(false);
    }
  }, []);

  // Load organization tasks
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
    void loadOrganization();
  }, [loadTasks, loadOrganization]);

  // Add or update a task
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

  const formatDate = (date?: string) => {
    if (!date) return "—";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "—"
      : parsed.toLocaleDateString();
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-8">

        {/* Dashboard Header */}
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

        {/* Organization Details */}
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-indigo-600">
                WORKSPACE MANAGEMENT
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">
                Organization Overview
              </h2>
            </div>

            <button
              onClick={loadOrganization}
              disabled={orgLoading}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {orgLoading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          {orgError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {orgError}
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">
                Organization
              </p>
              <h3 className="mt-3 text-xl font-bold text-slate-900">
                {orgLoading
                  ? "Loading..."
                  : organization?.name || "Not available"}
              </h3>
              <p className="mt-2 text-xs text-slate-500">
                {organization?.slug || "Workspace"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">
                Total Members
              </p>
              <p className="mt-3 text-3xl font-bold text-slate-900">
                {orgLoading ? "..." : members.length}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Organization memberships
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">
                Created On
              </p>
              <p className="mt-3 text-xl font-bold text-slate-900">
                {orgLoading
                  ? "..."
                  : formatDate(
                      organization?.createdAt ||
                      organization?.created_at
                    )}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Organization creation date
              </p>
            </div>
          </div>

          {/* Organization Members */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Organization Members
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Members and their current organization roles.
                </p>
              </div>

              <Link
                href="/organizations"
                className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                View Organization
              </Link>
            </div>

            {orgLoading ? (
              <p className="p-8 text-center text-sm text-slate-500">
                Loading members...
              </p>
            ) : members.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No organization members found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-4">Member</th>
                      <th className="px-5 py-4">Email</th>
                      <th className="px-5 py-4">Role</th>
                      <th className="px-5 py-4">Joined</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {members.map((member) => (
                      <tr key={member.membershipId}>
                        <td className="px-5 py-4 font-semibold text-slate-800">
                          {member.fullName}
                        </td>
                        <td className="px-5 py-4 text-slate-600">
                          {member.email}
                        </td>
                        <td className="px-5 py-4">
                          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                            {member.role.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-slate-500">
                          {formatDate(member.joinedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Task Statistics */}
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

        {/* Recent Tasks */}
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
