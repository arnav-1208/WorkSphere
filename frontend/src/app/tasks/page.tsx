
"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import DashboardLayout from "@/components/layout/DashboardLayout";
import TaskComments from "@/components/tasks/TaskComments";
import { apiRequest } from "@/lib/api";
import {
  useRealtime,
  type RealtimeTask,
} from "@/hooks/useRealtime";

type TaskStatus = "TODO" | "IN_PROGRESS" | "IN_REVIEW" | "DONE";
type TaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

interface TaskRecord {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assigned_to: string | null;
  due_date: string | null;
  created_at: string;
}

interface ProjectRecord {
  id: string;
  name: string;
}

interface MemberRecord {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  role: string;
  joinedAt: string;
}

interface ApiResponse<T> {
  success: boolean;
  tasks?: T[];
  projects?: T[];
  members?: T[];
  message?: string;
}

interface TaskForm {
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignedTo: string;
  dueDate: string;
}

const emptyForm: TaskForm = {
  projectId: "",
  title: "",
  description: "",
  status: "TODO",
  priority: "MEDIUM",
  assignedTo: "",
  dueDate: "",
};

const statusLabels: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  IN_REVIEW: "In Review",
  DONE: "Done",
};

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);

  const [form, setForm] = useState<TaskForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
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
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load task data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Real-time task creation.
  const handleTaskCreated = useCallback((task: RealtimeTask) => {
    setTasks((previous) => {
      if (previous.some((item) => item.id === task.id)) {
        return previous;
      }

      return [task as TaskRecord, ...previous];
    });
  }, []);

  // Real-time task update.
  const handleTaskUpdated = useCallback((task: RealtimeTask) => {
    setTasks((previous) => {
      const exists = previous.some((item) => item.id === task.id);

      if (!exists) {
        return [task as TaskRecord, ...previous];
      }

      return previous.map((item) =>
        item.id === task.id ? (task as TaskRecord) : item
      );
    });
  }, []);

  // Real-time task deletion.
  const handleTaskDeleted = useCallback((taskId: string) => {
    setTasks((previous) =>
      previous.filter((item) => item.id !== taskId)
    );
  }, []);

  useRealtime({
    onTaskCreated: handleTaskCreated,
    onTaskUpdated: handleTaskUpdated,
    onTaskAssigned: handleTaskUpdated,
    onTaskDeleted: handleTaskDeleted,
  });

  // Search and status filtering.
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const projectName =
        projects.find((project) => project.id === task.project_id)?.name || "";

      const matchesSearch =
        task.title.toLowerCase().includes(search.toLowerCase()) ||
        projectName.toLowerCase().includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "ALL" || task.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [tasks, projects, search, statusFilter]);

  const getProjectName = (projectId: string) => {
    return (
      projects.find((project) => project.id === projectId)?.name || "Unknown"
    );
  };

  const getMemberName = (membershipId: string | null) => {
    if (!membershipId) return "Unassigned";

    return (
      members.find((member) => member.membershipId === membershipId)
        ?.fullName || "Member"
    );
  };

  function openCreateForm() {
    setEditingId(null);
    setForm({
      ...emptyForm,
      projectId: projects[0]?.id || "",
    });
    setShowForm(true);
  }

  function openEditForm(task: TaskRecord) {
    setEditingId(task.id);

    setForm({
      projectId: task.project_id,
      title: task.title,
      description: task.description || "",
      status: task.status,
      priority: task.priority,
      assignedTo: task.assigned_to || "",
      dueDate: task.due_date ? task.due_date.slice(0, 10) : "",
    });

    setShowForm(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.projectId) {
      setError("Please create a project before adding a task.");
      return;
    }

    if (!form.title.trim()) {
      setError("Task title is required.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      projectId: form.projectId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      status: form.status,
      priority: form.priority,
      assignedTo: form.assignedTo || null,
      dueDate: form.dueDate || null,
    };

    try {
      if (editingId) {
        await apiRequest(`/tasks/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/tasks", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save task."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateTaskStatus(
    task: TaskRecord,
    status: TaskStatus
  ) {
    setError("");

    try {
      await apiRequest(`/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update task status."
      );
    }
  }

  async function deleteTask(taskId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    setError("");

    try {
      await apiRequest(`/tasks/${taskId}`, {
        method: "DELETE",
      });

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete task."
      );
    }
  }

  const todoCount = tasks.filter(
    (task) => task.status === "TODO"
  ).length;

  const progressCount = tasks.filter(
    (task) => task.status === "IN_PROGRESS"
  ).length;

  const reviewCount = tasks.filter(
    (task) => task.status === "IN_REVIEW"
  ).length;

  const doneCount = tasks.filter(
    (task) => task.status === "DONE"
  ).length;

  return (
    <DashboardLayout>
      <div className="space-y-6">

        {/* Page Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Tasks
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Create, manage and assign tasks to your organization members.
            </p>
          </div>

          <button
            onClick={openCreateForm}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            + Create Task
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Task Statistics */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: "To Do", count: todoCount },
            { label: "In Progress", count: progressCount },
            { label: "In Review", count: reviewCount },
            { label: "Completed", count: doneCount },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <p className="text-sm text-gray-500">
                {item.label}
              </p>

              <p className="mt-2 text-2xl font-bold text-gray-900">
                {item.count}
              </p>
            </div>
          ))}
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tasks or projects..."
            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-blue-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="DONE">Done</option>
          </select>
        </div>

        {/* Create / Edit Task Form */}
        {showForm && (
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">
                {editingId ? "Edit Task" : "Create New Task"}
              </h2>

              <button
                onClick={() => setShowForm(false)}
                className="text-sm text-gray-500 hover:text-gray-900"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">

                {/* Task Title */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Task Title *
                  </label>

                  <input
                    required
                    value={form.title}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        title: event.target.value,
                      })
                    }
                    placeholder="Enter task title"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                  />
                </div>

                {/* Project */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Project *
                  </label>

                  <select
                    required
                    value={form.projectId}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        projectId: event.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">Select Project</option>

                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Assign Member */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Assign Member
                  </label>

                  <select
                    value={form.assignedTo}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        assignedTo: event.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="">Unassigned</option>

                    {members.map((member) => (
                      <option
                        key={member.membershipId}
                        value={member.membershipId}
                      >
                        {member.fullName} ({member.role})
                      </option>
                    ))}
                  </select>

                  <p className="mt-1 text-xs text-gray-500">
                    Select an active member of your organization.
                  </p>
                </div>

                {/* Priority */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Priority
                  </label>

                  <select
                    value={form.priority}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        priority: event.target.value as TaskPriority,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>

                {/* Status */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Status
                  </label>

                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as TaskStatus,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                  >
                    <option value="TODO">To Do</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="IN_REVIEW">In Review</option>
                    <option value="DONE">Done</option>
                  </select>
                </div>

                {/* Due Date */}
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Due Date
                  </label>

                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        dueDate: event.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Description
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      description: event.target.value,
                    })
                  }
                  placeholder="Describe this task..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                />
              </div>

              {/* Form Actions */}
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving || projects.length === 0}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Task"
                      : "Create Task"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>

              {projects.length === 0 && (
                <p className="text-sm text-amber-700">
                  Create a project first before creating tasks.
                </p>
              )}
            </form>
          </div>
        )}

        {/* Tasks Table */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 px-5 py-4">
            <h2 className="font-semibold text-gray-900">
              All Tasks
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {filteredTasks.length} task(s) found
            </p>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">
              Loading tasks...
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">
              No tasks found. Create your first task.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3">Task</th>
                    <th className="px-5 py-3">Project</th>
                    <th className="px-5 py-3">Assignee</th>
                    <th className="px-5 py-3">Priority</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Due Date</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredTasks.map((task) => (
                    <Fragment key={task.id}>
                      <tr className="hover:bg-gray-50">
                        <td className="px-5 py-4">
                          <p className="font-medium text-gray-900">
                            {task.title}
                          </p>

                          {task.description && (
                            <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                              {task.description}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {getProjectName(task.project_id)}
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {getMemberName(task.assigned_to)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              task.priority === "URGENT"
                                ? "bg-red-100 text-red-700"
                                : task.priority === "HIGH"
                                  ? "bg-orange-100 text-orange-700"
                                  : task.priority === "MEDIUM"
                                    ? "bg-blue-100 text-blue-700"
                                    : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {task.priority}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <select
                            value={task.status}
                            onChange={(event) =>
                              updateTaskStatus(
                                task,
                                event.target.value as TaskStatus
                              )
                            }
                            className="rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs"
                          >
                            {Object.entries(statusLabels).map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              )
                            )}
                          </select>
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {task.due_date
                            ? new Date(task.due_date).toLocaleDateString()
                            : "—"}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex gap-3">
                            <button
                              onClick={() => openEditForm(task)}
                              className="font-medium text-blue-600 hover:text-blue-800"
                            >
                              Edit
                            </button>

                            <button
                              onClick={() => deleteTask(task.id)}
                              className="font-medium text-red-600 hover:text-red-800"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Task Comments */}
                      <tr>
                        <td colSpan={7} className="p-0">
                          <TaskComments taskId={task.id} />
                        </td>
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
