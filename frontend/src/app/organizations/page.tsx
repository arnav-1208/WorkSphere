
"use client";

import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";

interface Organization {
  id?: string;
  name?: string;
  slug?: string;
  description?: string | null;
  created_at?: string;
  [key: string]: unknown;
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
  data?: Organization;
}

interface MembersResponse {
  success: boolean;
  count?: number;
  members: Member[];
}

export default function OrganizationsPage() {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [orgResponse, memberResponse] = await Promise.all([
        apiRequest<OrganizationResponse>("/organizations/me"),
        apiRequest<MembersResponse>("/organizations/members"),
      ]);

      setOrganization(
        orgResponse.organization ?? orgResponse.data ?? null
      );
      setMembers(memberResponse.members ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load organization details."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredMembers = members.filter((member) => {
    const query = search.toLowerCase();

    return (
      member.fullName?.toLowerCase().includes(query) ||
      member.email?.toLowerCase().includes(query) ||
      member.role?.toLowerCase().includes(query)
    );
  });

  const getInitials = (name: string) =>
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase();

  const formatDate = (date?: string) => {
    if (!date) return "—";

    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime())
      ? "—"
      : parsed.toLocaleDateString();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-medium text-blue-600">
              WORKSPACE MANAGEMENT
            </p>
            <h1 className="mt-1 text-2xl font-bold text-gray-900">
              Organizations
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              View your organization and manage your understanding of its
              membership.
            </p>
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
            <button
              onClick={loadData}
              className="ml-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-gray-500">
            Loading organization details...
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <p className="text-sm text-gray-500">Organization</p>
                <h2 className="mt-2 text-xl font-bold text-gray-900">
                  {organization?.name || "Organization"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {organization?.slug || "Workspace"}
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <p className="text-sm text-gray-500">Total Members</p>
                <p className="mt-2 text-3xl font-bold text-gray-900">
                  {members.length}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Organization memberships
                </p>
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <p className="text-sm text-gray-500">Created On</p>
                <p className="mt-2 text-xl font-bold text-gray-900">
                  {formatDate(organization?.created_at)}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Organization creation date
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white">
              <div className="flex flex-col justify-between gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold text-gray-900">
                    Organization Members
                  </h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Members and their current organization roles.
                  </p>
                </div>

                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search members..."
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 sm:w-64"
                />
              </div>

              {filteredMembers.length === 0 ? (
                <div className="p-10 text-center">
                  <p className="font-medium text-gray-700">
                    No members found
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Try another search term.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                      <tr>
                        <th className="px-5 py-4 font-semibold">Member</th>
                        <th className="px-5 py-4 font-semibold">Email</th>
                        <th className="px-5 py-4 font-semibold">Role</th>
                        <th className="px-5 py-4 font-semibold">Joined</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {filteredMembers.map((member) => (
                        <tr
                          key={member.membershipId}
                          className="hover:bg-gray-50"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                                {getInitials(member.fullName || "Member")}
                              </div>
                              <span className="font-semibold text-gray-900">
                                {member.fullName || "Unnamed member"}
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-4 text-gray-600">
                            {member.email}
                          </td>

                          <td className="px-5 py-4">
                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                              {(member.role || "MEMBER").replaceAll("_", " ")}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-gray-500">
                            {formatDate(member.joinedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
