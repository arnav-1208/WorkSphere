
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";
import { useRealtime } from "@/hooks/useRealtime";
import type { RealtimeSubtask } from "@/hooks/useRealtime";

type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE";

interface TaskRecord {
  id: string;
  title: string;
}

interface MemberRecord {
  membershipId: string;
  fullName: string;
  email: string;
  role: string;
}

interface SubtaskRecord {
  id: string;
  task_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  assigned_to: string | null;
  due_date: string | null;
  created_at: string;
}

interface ApiResponse<T> {
  success: boolean;
  tasks?: T[];
  members?: T[];
  subtasks?: T[];
  message?: string;
}

interface SubtaskForm {
  title: string;
  description: string;
  status: TaskStatus;
  assignedTo: string;
  dueDate: string;
}

const emptyForm: SubtaskForm = {
  title: "",
  description: "",
  status: "TODO",
  assignedTo: "",
  dueDate: "",
};

const statusLabels: Record<TaskStatus, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  DONE: "Completed",
};

export default function SubtasksPage() {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [subtasks, setSubtasks] = useState<SubtaskRecord[]>([]);

  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [form, setForm] = useState<SubtaskForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
    const handleSubtaskCreated = useCallback(
    (subtask: RealtimeSubtask) => {
      if (subtask.task_id !== selectedTaskId) return;

      setSubtasks((current) => {
        if (current.some((item) => item.id === subtask.id)) {
          return current;
        }

        return [...current, subtask as SubtaskRecord];
      });
    },
    [selectedTaskId]
  );

  const handleSubtaskUpdated = useCallback(
    (subtask: RealtimeSubtask) => {
      setSubtasks((current) => {
        if (subtask.task_id !== selectedTaskId) {
          return current.filter((item) => item.id !== subtask.id);
        }

        const exists = current.some((item) => item.id === subtask.id);

        if (!exists) {
          return [...current, subtask as SubtaskRecord];
        }

        return current.map((item) =>
          item.id === subtask.id ? (subtask as SubtaskRecord) : item
        );
      });
    },
    [selectedTaskId]
  );

  const handleSubtaskDeleted = useCallback(
    (subtaskId: string, taskId?: string) => {
      if (taskId && taskId !== selectedTaskId) return;

      setSubtasks((current) =>
        current.filter((item) => item.id !== subtaskId)
      );
    },
    [selectedTaskId]
  );

  useRealtime({
    onSubtaskCreated: handleSubtaskCreated,
    onSubtaskUpdated: handleSubtaskUpdated,
    onSubtaskDeleted: handleSubtaskDeleted,
  });

  useEffect(() => {
    async function loadInitialData() {
      setLoading(true);
      setError("");

      try {
        const [taskResponse, memberResponse] = await Promise.all([
          apiRequest<ApiResponse<TaskRecord>>("/tasks"),
          apiRequest<ApiResponse<MemberRecord>>("/organizations/members"),
        ]);

        const loadedTasks = taskResponse.tasks || [];

        setTasks(loadedTasks);
        setMembers(memberResponse.members || []);

        if (loadedTasks.length > 0) {
          setSelectedTaskId(loadedTasks[0].id);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load data."
        );
      } finally {
        setLoading(false);
      }
    }

    loadInitialData();
  }, []);

  async function loadSubtasks(taskId: string) {
    if (!taskId) {
      setSubtasks([]);
      return;
    }

    setError("");

    try {
      const response = await apiRequest<ApiResponse<SubtaskRecord>>(
        `/subtasks/tasks/${taskId}`
      );

      setSubtasks(response.subtasks || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load subtasks."
      );
      setSubtasks([]);
    }
  }

  useEffect(() => {
    loadSubtasks(selectedTaskId);
  }, [selectedTaskId]);

  const filteredSubtasks = useMemo(() => {
    return subtasks.filter((subtask) =>
      subtask.title.toLowerCase().includes(search.toLowerCase())
    );
  }, [subtasks, search]);

  const completedCount = subtasks.filter(
    (item) => item.status === "DONE"
  ).length;

  const progress = subtasks.length
    ? Math.round((completedCount / subtasks.length) * 100)
    : 0;

  const getMemberName = (membershipId: string | null) => {
    if (!membershipId) return "Unassigned";

    return (
      members.find((member) => member.membershipId === membershipId)
        ?.fullName || "Member"
    );
  };

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEditForm(subtask: SubtaskRecord) {
    setEditingId(subtask.id);

    setForm({
      title: subtask.title,
      description: subtask.description || "",
      status: subtask.status,
      assignedTo: subtask.assigned_to || "",
      dueDate: subtask.due_date
        ? subtask.due_date.slice(0, 10)
        : "",
    });

    setShowForm(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedTaskId) {
      setError("Please select a parent task.");
      return;
    }

    if (!form.title.trim()) {
      setError("Subtask title is required.");
      return;
    }

    setSaving(true);
    setError("");

    const payload = {
      taskId: selectedTaskId,
      title: form.title.trim(),
      description: form.description.trim() || null,
      status: form.status,
      assignedTo: form.assignedTo || null,
      dueDate: form.dueDate || null,
    };

    try {
      if (editingId) {
        await apiRequest(`/subtasks/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: payload.title,
            description: payload.description,
            status: payload.status,
            assignedTo: payload.assignedTo,
            dueDate: payload.dueDate,
          }),
        });
      } else {
        await apiRequest("/subtasks", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      await loadSubtasks(selectedTaskId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save subtask."
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(
    subtask: SubtaskRecord,
    status: TaskStatus
  ) {
    setError("");

    try {
      await apiRequest(`/subtasks/${subtask.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });

      await loadSubtasks(selectedTaskId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update status."
      );
    }
  }

  async function deleteSubtask(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this subtask?"
    );

    if (!confirmed) return;

    setError("");

    try {
      await apiRequest(`/subtasks/${id}`, {
        method: "DELETE",
      });

      await loadSubtasks(selectedTaskId);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete subtask."
      );
    }
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Subtasks
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Break large tasks into smaller actionable steps.
            </p>
          </div>

          <button
            onClick={openCreateForm}
            disabled={!selectedTaskId}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            + Create Subtask
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Select Parent Task
          </label>

          <select
            value={selectedTaskId}
            onChange={(event) => setSelectedTaskId(event.target.value)}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm"
          >
            <option value="">Select a task</option>

            {tasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: "Total Subtasks", count: subtasks.length },
            {
              label: "To Do",
              count: subtasks.filter((s) => s.status === "TODO").length,
            },
            {
              label: "In Progress",
              count: subtasks.filter(
                (s) => s.status === "IN_PROGRESS"
              ).length,
            },
            { label: "Completed", count: completedCount },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <p className="text-sm text-gray-500">{item.label}</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {item.count}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                Subtask Completion
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                {completedCount} of {subtasks.length} completed
              </p>
            </div>

            <span className="text-lg font-bold text-blue-600">
              {progress}%
            </span>
          </div>

          <div className="mt-4 h-3 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {showForm && (
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="mb-5 text-lg font-semibold text-gray-900">
              {editingId ? "Edit Subtask" : "Create New Subtask"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Subtask Title *
                  </label>
                  <input
                    required
                    maxLength={255}
                    value={form.title}
                    onChange={(event) =>
                      setForm({ ...form, title: event.target.value })
                    }
                    placeholder="Enter subtask title"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Assign Member
                  </label>
                  <select
                    value={form.assignedTo}
                    onChange={(event) =>
                      setForm({ ...form, assignedTo: event.target.value })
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
                </div>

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
                    <option value="DONE">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(event) =>
                      setForm({ ...form, dueDate: event.target.value })
                    }
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Describe this subtask..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Subtask"
                      : "Create Subtask"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-gray-900">
                Subtask List
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                {filteredSubtasks.length} subtask(s) found
              </p>
            </div>

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search subtasks..."
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">
              Loading tasks...
            </div>
          ) : !selectedTaskId ? (
            <div className="p-8 text-center text-sm text-gray-500">
              Create a parent task first.
            </div>
          ) : filteredSubtasks.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500">
              No subtasks found. Create your first subtask.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3">Subtask</th>
                    <th className="px-5 py-3">Assignee</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Due Date</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredSubtasks.map((subtask) => (
                    <tr key={subtask.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900">
                          {subtask.title}
                        </p>
                        {subtask.description && (
                          <p className="mt-1 max-w-xs truncate text-xs text-gray-500">
                            {subtask.description}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {getMemberName(subtask.assigned_to)}
                      </td>

                      <td className="px-5 py-4">
                        <select
                          value={subtask.status}
                          onChange={(event) =>
                            updateStatus(
                              subtask,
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
                        {subtask.due_date
                          ? new Date(
                              subtask.due_date
                            ).toLocaleDateString()
                          : "—"}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex gap-3">
                          <button
                            onClick={() => openEditForm(subtask)}
                            className="font-medium text-blue-600 hover:text-blue-800"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => deleteSubtask(subtask.id)}
                            className="font-medium text-red-600 hover:text-red-800"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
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
