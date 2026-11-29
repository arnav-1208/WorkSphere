
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";
import {
  useRealtime,
  type RealtimeProject,
} from "@/hooks/useRealtime";
import type { ProjectStatus, ProjectPriority } from "@/types/project";

interface ProjectRecord {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  created_by: string;
  created_at: string;
  updated_at: string;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  projects?: T;
  project?: T;
}

const statusLabel: Record<ProjectStatus, string> = {
  PLANNING: "Planning",
  IN_PROGRESS: "In Progress",
  ON_HOLD: "On Hold",
  COMPLETED: "Completed",
};

const initialForm = {
  name: "",
  description: "",
  priority: "MEDIUM" as ProjectPriority,
  status: "PLANNING" as ProjectStatus,
};

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadProjects() {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest<ApiResponse<ProjectRecord[]>>(
        "/projects"
      );

      setProjects(response.projects || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load projects."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProjects();
  }, []);

  // Real-time project event handlers
  const handleProjectCreated = useCallback(
    (project: RealtimeProject) => {
      setProjects((previous) => {
        if (previous.some((item) => item.id === project.id)) {
          return previous;
        }

        return [project as ProjectRecord, ...previous];
      });
    },
    []
  );

  const handleProjectUpdated = useCallback(
    (project: RealtimeProject) => {
      setProjects((previous) =>
        previous.map((item) =>
          item.id === project.id ? (project as ProjectRecord) : item
        )
      );
    },
    []
  );

  const handleProjectDeleted = useCallback((projectId: string) => {
    setProjects((previous) =>
      previous.filter((item) => item.id !== projectId)
    );
  }, []);

  useRealtime({
    onProjectCreated: handleProjectCreated,
    onProjectUpdated: handleProjectUpdated,
    onProjectDeleted: handleProjectDeleted,
  });

  const filteredProjects = useMemo(() => {
    return projects.filter((project) => {
      const matchesSearch =
        project.name.toLowerCase().includes(search.toLowerCase()) ||
        (project.description || "")
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        status === "ALL" || project.status === status;

      return matchesSearch && matchesStatus;
    });
  }, [projects, search, status]);

  function resetForm() {
    setForm(initialForm);
    setEditingId(null);
    setShowForm(false);
  }

  function startEditing(project: ProjectRecord) {
    setForm({
      name: project.name,
      description: project.description || "",
      priority: project.priority,
      status: project.status,
    });

    setEditingId(project.id);
    setShowForm(true);
    setError("");
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        priority: form.priority,
        status: form.status,
      };

      if (editingId) {
        const response = await apiRequest<ApiResponse<ProjectRecord>>(
          `/projects/${editingId}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );

        if (response.project) {
          setProjects((previous) =>
            previous.map((project) =>
              project.id === editingId ? response.project! : project
            )
          );
        }
      } else {
        const response = await apiRequest<ApiResponse<ProjectRecord>>(
          "/projects",
          {
            method: "POST",
            body: JSON.stringify(payload),
          }
        );

        if (response.project) {
          setProjects((previous) => {
            const alreadyExists = previous.some(
              (project) => project.id === response.project!.id
            );

            if (alreadyExists) return previous;

            return [response.project!, ...previous];
          });
        }
      }

      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save project."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(project: ProjectRecord) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${project.name}"?`
    );

    if (!confirmed) return;

    setError("");

    try {
      await apiRequest(`/projects/${project.id}`, {
        method: "DELETE",
      });

      setProjects((previous) =>
        previous.filter((item) => item.id !== project.id)
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete project."
      );
    }
  }

  return (
    <DashboardLayout>
      <main className="min-h-screen bg-slate-50 p-6 md:p-10">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-blue-600">
                WORKSPHERE / WORKSPACE
              </p>

              <h1 className="mt-2 text-3xl font-bold text-slate-900">
                Projects
              </h1>

              <p className="mt-2 text-slate-500">
                Manage and track your organization projects.
              </p>
            </div>

            <button
              onClick={() => {
                setError("");
                setEditingId(null);
                setForm(initialForm);
                setShowForm(true);
              }}
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white shadow hover:bg-blue-700"
            >
              + New Project
            </button>
          </div>

          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">Total Projects</p>
              <h2 className="mt-2 text-3xl font-bold text-slate-900">
                {projects.length}
              </h2>
            </div>

            <div className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">In Progress</p>
              <h2 className="mt-2 text-3xl font-bold text-blue-600">
                {projects.filter((p) => p.status === "IN_PROGRESS").length}
              </h2>
            </div>

            <div className="rounded-2xl border bg-white p-5">
              <p className="text-sm text-slate-500">Completed</p>
              <h2 className="mt-2 text-3xl font-bold text-green-600">
                {projects.filter((p) => p.status === "COMPLETED").length}
              </h2>
            </div>
          </div>

          <div className="mb-6 flex flex-col gap-3 sm:flex-row">
            <input
              placeholder="Search projects..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border bg-white px-4 py-3 text-slate-800 outline-none focus:border-blue-500"
            />

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border bg-white px-4 py-3 text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="PLANNING">Planning</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          {showForm && (
            <div className="mb-8 rounded-2xl border bg-white p-6 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">
                  {editingId ? "Edit Project" : "Create New Project"}
                </h2>

                <button
                  onClick={resetForm}
                  className="text-xl text-slate-500 hover:text-red-600"
                  type="button"
                  aria-label="Close form"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="grid gap-4 md:grid-cols-2"
              >
                <input
                  required
                  maxLength={150}
                  placeholder="Project Name"
                  value={form.name}
                  onChange={(e) =>
                    setForm({ ...form, name: e.target.value })
                  }
                  className="rounded-lg border p-3 text-slate-900"
                />

                <label className="text-sm text-slate-600">
                  Priority
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        priority: e.target.value as ProjectPriority,
                      })
                    }
                    className="mt-1 w-full rounded-lg border p-3 text-slate-900"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </label>

                <textarea
                  maxLength={5000}
                  placeholder="Project Description (optional)"
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="rounded-lg border p-3 text-slate-900 md:col-span-2"
                />

                <label className="text-sm text-slate-600">
                  Status
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as ProjectStatus,
                      })
                    }
                    className="mt-1 w-full rounded-lg border p-3 text-slate-900"
                  >
                    <option value="PLANNING">Planning</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </label>

                <div className="flex items-end gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Update Project"
                        : "Create Project"}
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

          {loading ? (
            <div className="rounded-xl bg-white p-10 text-center text-slate-500">
              Loading projects...
            </div>
          ) : (
            <>
              <div className="grid gap-5 md:grid-cols-2">
                {filteredProjects.map((project) => (
                  <article
                    key={project.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">
                          {project.name}
                        </h2>

                        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-500">
                          {project.description || "No description provided."}
                        </p>
                      </div>

                      <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                        {statusLabel[project.status]}
                      </span>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">
                        Priority: {project.priority}
                      </span>

                      <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">
                        Created:{" "}
                        {new Date(project.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="mt-5 flex items-center justify-between border-t pt-4">
                      <span className="text-xs text-slate-400">
                        Updated:{" "}
                        {new Date(project.updated_at).toLocaleDateString()}
                      </span>

                      <div className="flex gap-2">
                        <button
                          onClick={() => startEditing(project)}
                          className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => handleDelete(project)}
                          className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {filteredProjects.length === 0 && (
                <p className="rounded-xl bg-white p-10 text-center text-slate-500">
                  {projects.length === 0
                    ? "No projects available. Create your first project."
                    : "No projects found for this search or status."}
                </p>
              )}
            </>
          )}
        </div>
      </main>
    </DashboardLayout>
  );
}
