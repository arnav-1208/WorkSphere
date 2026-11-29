
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";
import {
  useRealtime,
  type RealtimeActivity,
} from "@/hooks/useRealtime";

interface ActivityRecord extends RealtimeActivity {}

interface MemberRecord {
  membershipId: string;
  fullName: string;
  email: string;
  role: string;
}

interface ActivityResponse {
  success: boolean;
  activities: ActivityRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  message?: string;
}

interface MembersResponse {
  success: boolean;
  members?: MemberRecord[];
}

const PAGE_SIZE = 20;

const entityLabels: Record<string, string> = {
  TASK: "Task",
  PROJECT: "Project",
  MILESTONE: "Milestone",
  SUBTASK: "Subtask",
  ORGANIZATION: "Organization",
  MEMBER: "Member",
};

function formatAction(action: string): string {
  return action
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatEntity(entityType: string): string {
  return (
    entityLabels[entityType.toUpperCase()] ||
    entityType.replace(/_/g, " ")
  );
}

function formatDate(date: string): string {
  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Unknown date";
  }

  return parsed.toLocaleString();
}

export default function ActivityLogsPage() {
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [entityType, setEntityType] = useState("");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const query = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });

      if (entityType) {
        query.set("entityType", entityType);
      }

      const response = await apiRequest<ActivityResponse>(
        `/activity-logs?${query.toString()}`
      );

      setActivities(response.activities || []);
      setTotal(response.pagination?.total || 0);
      setTotalPages(response.pagination?.totalPages || 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load activity logs."
      );
    } finally {
      setLoading(false);
    }
  }, [page, entityType]);

  const loadMembers = useCallback(async () => {
    try {
      const response = await apiRequest<MembersResponse>(
        "/organizations/members"
      );

      setMembers(response.members || []);
    } catch (err) {
      console.error("Unable to load organization members:", err);
    }
  }, []);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleActivityCreated = useCallback(
    (activity: RealtimeActivity) => {
      if (
        entityType &&
        activity.entityType.toUpperCase() !== entityType.toUpperCase()
      ) {
        return;
      }

      if (page !== 1) return;

      setActivities((current) => {
        if (current.some((item) => item.id === activity.id)) {
          return current;
        }

        return [activity, ...current].slice(0, PAGE_SIZE);
      });

      setTotal((current) => current + 1);
      setTotalPages((current) =>
        Math.ceil((current + 1) / PAGE_SIZE)
      );
    },
    [entityType, page]
  );

  useRealtime({
    onActivityCreated: handleActivityCreated,
  });

  const filteredActivities = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return activities;

    return activities.filter((activity) => {
      const memberName =
        members.find(
          (member) =>
            member.membershipId === activity.actorMembershipId
        )?.fullName || "";

      const details = JSON.stringify(activity.details || {});

      return [
        activity.action,
        activity.entityType,
        activity.entityId,
        memberName,
        details,
      ]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });
  }, [activities, members, search]);

  const getMemberName = (membershipId: string) => {
    return (
      members.find(
        (member) => member.membershipId === membershipId
      )?.fullName || "Organization Member"
    );
  };

  const handleEntityChange = (value: string) => {
    setEntityType(value);
    setPage(1);
  };

  const firstRecord = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastRecord = Math.min(page * PAGE_SIZE, total);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Activity Logs
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Track activities and changes across your organization.
            </p>
          </div>

          <button
            onClick={loadActivities}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh Activities"}
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Activities</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {total}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Current Page</p>
            <p className="mt-2 text-3xl font-bold text-blue-600">
              {page}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Available Pages</p>
            <p className="mt-2 text-3xl font-bold text-indigo-600">
              {totalPages}
            </p>
          </div>
        </div>

        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Filter by Entity
              </label>

              <select
                value={entityType}
                onChange={(event) =>
                  handleEntityChange(event.target.value)
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
              >
                <option value="">All Activities</option>
                <option value="TASK">Tasks</option>
                <option value="PROJECT">Projects</option>
                <option value="MILESTONE">Milestones</option>
                <option value="SUBTASK">Subtasks</option>
                <option value="ORGANIZATION">Organizations</option>
                <option value="MEMBER">Members</option>
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Search Activities
              </label>

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search action, member or details..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-200 p-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold text-gray-900">
                  Organization Activity Timeline
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Latest recorded organization activities.
                </p>
              </div>

              <span className="inline-flex items-center gap-2 text-xs font-medium text-green-700">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                Live updates enabled
              </span>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Loading activities...
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-medium text-gray-700">
                No activities found.
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Activities will appear here when organization changes are recorded.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="flex gap-4 p-5 transition hover:bg-gray-50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                    {getMemberName(activity.actorMembershipId)
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col justify-between gap-2 sm:flex-row">
                      <div>
                        <p className="font-semibold text-gray-900">
                          {getMemberName(activity.actorMembershipId)}
                        </p>

                        <p className="mt-1 text-sm text-gray-600">
                          {formatAction(activity.action)}{" "}
                          <span className="font-medium text-gray-900">
                            {formatEntity(activity.entityType)}
                          </span>
                        </p>
                      </div>

                      <span className="shrink-0 text-xs text-gray-400">
                        {formatDate(activity.createdAt)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
                        {formatEntity(activity.entityType)}
                      </span>

                      <span className="text-xs text-gray-400">
                        ID: {activity.entityId}
                      </span>
                    </div>

                    {activity.details &&
                      Object.keys(activity.details).length > 0 && (
                        <details className="mt-3">
                          <summary className="cursor-pointer text-xs font-medium text-gray-500 hover:text-gray-800">
                            View activity details
                          </summary>

                          <pre className="mt-2 overflow-x-auto rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
                            {JSON.stringify(activity.details, null, 2)}
                          </pre>
                        </details>
                      )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col justify-between gap-3 border-t border-gray-200 px-5 py-4 sm:flex-row sm:items-center">
            <p className="text-xs text-gray-500">
              Showing {firstRecord}–{lastRecord} of {total} activities
            </p>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1 || loading}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="px-2 text-sm text-gray-600">
                {page} / {Math.max(totalPages, 1)}
              </span>

              <button
                onClick={() =>
                  setPage((current) =>
                    Math.min(totalPages, current + 1)
                  )
                }
                disabled={page >= totalPages || loading}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>

        <p className="text-xs text-gray-400">
          Activity records are retrieved from the organization-scoped
          activity log API. New records are received through real-time events.
        </p>
      </div>
    </DashboardLayout>
  );
}
