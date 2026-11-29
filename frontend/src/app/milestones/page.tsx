
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";
import {
  useRealtime,
  type RealtimeMilestone,
} from "@/hooks/useRealtime";

type MilestoneStatus =
  | "PLANNED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "ON_HOLD";

interface MilestoneRecord extends RealtimeMilestone {}

interface ProjectRecord {
  id: string;
  name: string;
  status: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  milestones?: T[];
  projects?: T[];
  milestone?: T;
}

const statusLabel: Record<MilestoneStatus, string> = {
  PLANNED: "Planned",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
};

const statusStyle: Record<MilestoneStatus, string> = {
  PLANNED: "bg-slate-100 text-slate-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
  ON_HOLD: "bg-amber-100 text-amber-700",
};

const initialForm = {
  projectId: "",
  title: "",
  description: "",
  status: "PLANNED" as MilestoneStatus,
  dueDate: "",
};

export default function MilestonesPage() {
  const [milestones, setMilestones] = useState<MilestoneRecord[]>([]);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [projectFilter, setProjectFilter] = useState("ALL");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [milestoneResponse, projectResponse] = await Promise.all([
        apiRequest<ApiResponse<MilestoneRecord>>("/milestones"),
        apiRequest<ApiResponse<ProjectRecord>>("/projects"),
      ]);

      setMilestones(milestoneResponse.milestones || []);
      setProjects(projectResponse.projects || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load milestones."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Real-time milestone event handlers
  const handleMilestoneCreated = useCallback(
    (milestone: RealtimeMilestone) => {
      setMilestones((previous) => {
        if (previous.some((item) => item.id === milestone.id)) {
          return previous;
        }

        return [milestone, ...previous];
      });
    },
    []
  );

  const handleMilestoneUpdated = useCallback(
    (milestone: RealtimeMilestone) => {
      setMilestones((previous) =>
        previous.map((item) =>
          item.id === milestone.id ? milestone : item
        )
      );
    },
    []
  );

  const handleMilestoneDeleted = useCallback(
    (milestoneId: string) => {
      setMilestones((previous) =>
        previous.filter((item) => item.id !== milestoneId)
      );
    },
    []
  );

  useRealtime({
    onMilestoneCreated: handleMilestoneCreated,
    onMilestoneUpdated: handleMilestoneUpdated,
    onMilestoneDeleted: handleMilestoneDeleted,
  });

  const filteredMilestones = useMemo(() => {
    return milestones.filter((milestone) => {
      const matchesSearch =
        milestone.title.toLowerCase().includes(search.toLowerCase()) ||
        (milestone.description || "")
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "ALL" ||
        milestone.status === statusFilter;

      const matchesProject =
        projectFilter === "ALL" ||
        milestone.project_id === projectFilter;

      return matchesSearch && matchesStatus && matchesProject;
    });
  }, [milestones, search, statusFilter, projectFilter]);

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  }

  function startCreating() {
    setError("");
    setEditingId(null);
    setForm(initialForm);
    setShowForm(true);
  }

  function startEditing(milestone: MilestoneRecord) {
    setForm({
      projectId: milestone.project_id,
      title: milestone.title,
      description: milestone.description || "",
      status: milestone.status,
      dueDate: milestone.due_date
        ? milestone.due_date.slice(0, 10)
        : "",
    });

    setEditingId(milestone.id);
    setShowForm(true);
    setError("");
  }

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSaving(true);
    setError("");

    try {
      const payload = {
        projectId: form.projectId,
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: form.status,
        dueDate: form.dueDate || null,
      };

      if (editingId) {
        const response = await apiRequest<ApiResponse<MilestoneRecord>>(
          `/milestones/${editingId}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              title: payload.title,
              description: payload.description,
              status: payload.status,
              dueDate: payload.dueDate,
            }),
          }
        );

        if (response.milestone) {
          setMilestones((previous) =>
            previous.map((item) =>
              item.id === editingId
                ? response.milestone!
                : item
            )
          );
        }
      } else {
        const response = await apiRequest<ApiResponse<MilestoneRecord>>(
          "/milestones",
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );

        if (response.milestone) {
          setMilestones((previous) => {
            if (
              previous.some(
                (item) => item.id === response.milestone!.id
              )
            ) {
              return previous;
            }

            return [response.milestone!, ...previous];
          });
        }
      }

      resetForm();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save milestone."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(milestone: MilestoneRecord) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${milestone.title}"?`
    );

    if (!confirmed) return;

    setError("");

    try {
      await apiRequest(`/milestones/${milestone.id}`, {
        method: "DELETE",
      });

      setMilestones((previous) =>
        previous.filter((item) => item.id !== milestone.id)
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete milestone."
      );
    }
  }

  function getProjectName(projectId: string): string {
    return (
      projects.find((project) => project.id === projectId)?.name ||
      "Unknown Project"
    );
  }

  const completedCount = milestones.filter(
    (item) => item.status === "COMPLETED"
  ).length;

  const inProgressCount = milestones.filter(
    (item) => item.status === "IN_PROGRESS"
  ).length;

  const plannedCount = milestones.filter(
    (item) => item.status === "PLANNED"
  ).length;

  const onHoldCount = milestones.filter(
    (item) => item.status === "ON_HOLD"
  ).length;

  return (
    <DashboardLayout>
      <main className="min-h-screen bg-slate-50 p-6 md:p-10">
        <div className="mx-auto max-w-7xl">

          {/* Header */}
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-blue-600">
                WORKSPHERE / WORKSPACE
              </p>

              <h1 className="mt-2 text-3xl font-bold text-slate-900">
                Milestones
              </h1>

              <p className="mt-2 text-slate-500">
                Plan, manage and track your project milestones.
              </p>
            </div>

            <button
              onClick={startCreating}
              disabled={projects.length === 0}
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              + New Milestone
            </button>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Statistics */}
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">Total Milestones</p>
              <h2 className="mt-2 text-3xl font-bold text-slate-900">
                {milestones.length}
              </h2>
            </div>

            <div className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">In Progress</p>
              <h2 className="mt-2 text-3xl font-bold text-blue-600">
                {inProgressCount}
              </h2>
            </div>

            <div className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">Completed</p>
              <h2 className="mt-2 text-3xl font-bold text-green-600">
                {completedCount}
              </h2>
            </div>

            <div className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">Planned / On Hold</p>
              <h2 className="mt-2 text-3xl font-bold text-amber-600">
                {plannedCount + onHoldCount}
              </h2>
            </div>
          </div>

          {/* Filters */}
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            <input
              placeholder="Search milestones..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border bg-white px-4 py-3 text-slate-800 outline-none focus:border-blue-500"
            />

            <select
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              className="rounded-xl border bg-white px-4 py-3 text-slate-700"
            >
              <option value="ALL">All Projects</option>

              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border bg-white px-4 py-3 text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="PLANNED">Planned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="ON_HOLD">On Hold</option>
            </select>
          </div>

          {/* Create / Edit Form */}
          {showForm && (
            <div className="mb-8 rounded-2xl border bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingId ? "Edit Milestone" : "Create New Milestone"}
                </h2>

                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xl text-slate-500 hover:text-red-600"
                  aria-label="Close form"
                >
                  ×
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="grid gap-4 md:grid-cols-2"
              >
                <label className="text-sm text-slate-600">
                  Project
                  <select
                    required
                    value={form.projectId}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        projectId: event.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border p-3 text-slate-900"
                  >
                    <option value="">Select Project</option>

                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm text-slate-600">
                  Milestone Title
                  <input
                    required
                    maxLength={200}
                    placeholder="Enter milestone title"
                    value={form.title}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        title: event.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border p-3 text-slate-900"
                  />
                </label>

                <label className="text-sm text-slate-600">
                  Status
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as MilestoneStatus,
                      })
                    }
                    className="mt-1 w-full rounded-lg border p-3 text-slate-900"
                  >
                    <option value="PLANNED">Planned</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="ON_HOLD">On Hold</option>
                  </select>
                </label>

                <label className="text-sm text-slate-600">
                  Due Date
                  <input
                    type="date"
                    value={form.dueDate}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        dueDate: event.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border p-3 text-slate-900"
                  />
                </label>

                <label className="text-sm text-slate-600 md:col-span-2">
                  Description
                  <textarea
                    maxLength={5000}
                    rows={4}
                    placeholder="Enter milestone description (optional)"
                    value={form.description}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        description: event.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border p-3 text-slate-900"
                  />
                </label>

                <div className="flex items-end gap-3 md:col-span-2">
                  <button
                    type="submit"
                    disabled={saving || projects.length === 0}
                    className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Update Milestone"
                        : "Create Milestone"}
                  </button>

                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded-lg border px-6 py-3 text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Milestone List */}
          {loading ? (
            <div className="rounded-xl bg-white p-10 text-center text-slate-500">
              Loading milestones...
            </div>
          ) : (
            <>
              <div className="grid gap-5 md:grid-cols-2">
                {filteredMilestones.map((milestone) => (
                  <article
                    key={milestone.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="text-lg font-bold text-slate-900">
                          {milestone.title}
                        </h2>

                        <p className="mt-2 text-sm font-medium text-blue-600">
                          {getProjectName(milestone.project_id)}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                          statusStyle[milestone.status]
                        }`}
                      >
                        {statusLabel[milestone.status]}
                      </span>
                    </div>

                    <p className="mt-4 whitespace-pre-wrap text-sm text-slate-500">
                      {milestone.description ||
                        "No description provided."}
                    </p>

                    <div className="mt-5 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">
                        Due:{" "}
                        {milestone.due_date
                          ? new Date(
                              milestone.due_date
                            ).toLocaleDateString()
                          : "Not set"}
                      </span>

                      <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">
                        Created:{" "}
                        {new Date(
                          milestone.created_at
                        ).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t pt-4">
                      <span className="text-xs text-slate-400">
                        Updated:{" "}
                        {new Date(
                          milestone.updated_at
                        ).toLocaleDateString()}
                      </span>

                      <div className="flex gap-2">
                        <button
                          onClick={() => startEditing(milestone)}
                          className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => handleDelete(milestone)}
                          className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {filteredMilestones.length === 0 && (
                <p className="rounded-xl bg-white p-10 text-center text-slate-500">
                  {milestones.length === 0
                    ? "No milestones available. Create your first milestone."
                    : "No milestones found for this search or filter."}
                </p>
              )}
            </>
          )}
        </div>
      </main>
    </DashboardLayout>
  );
}
