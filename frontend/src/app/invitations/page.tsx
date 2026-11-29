
"use client";

import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";

type InvitationRole =
  | "ADMIN"
  | "PROJECT_MANAGER"
  | "MEMBER"
  | "AUDITOR";

interface Invitation {
  id: string;
  email: string;
  role: InvitationRole;
  status: string;
  expiresAt: string;
  acceptedAt?: string | null;
  createdAt: string;
}

interface ListResponse {
  success: boolean;
  count: number;
  invitations: Invitation[];
}

interface CreateResponse {
  success: boolean;
  message: string;
  invitation: Invitation;
}

interface ActionResponse {
  success: boolean;
  message: string;
}

const roles: InvitationRole[] = [
  "ADMIN",
  "PROJECT_MANAGER",
  "MEMBER",
  "AUDITOR",
];

export default function InvitationsPage() {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InvitationRole>("MEMBER");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadInvitations = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiRequest<ListResponse>(
        "/invitations"
      );

      setInvitations(response.invitations || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load invitations."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInvitations();
  }, [loadInvitations]);

  const createInvitation = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setCreating(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiRequest<CreateResponse>(
        "/invitations",
        {
          method: "POST",
          body: JSON.stringify({
            email: normalizedEmail,
            role,
          }),
        }
      );

      setSuccess(
        response.message || "Invitation email sent successfully."
      );

      setEmail("");
      setRole("MEMBER");

      await loadInvitations();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send invitation."
      );
    } finally {
      setCreating(false);
    }
  };

  const revokeInvitation = async (id: string) => {
    const confirmed = window.confirm(
      "Are you sure you want to revoke this invitation?"
    );

    if (!confirmed) return;

    setRevoking(id);
    setError("");
    setSuccess("");

    try {
      const response = await apiRequest<ActionResponse>(
        `/invitations/${id}`,
        { method: "DELETE" }
      );

      setSuccess(
        response.message || "Invitation revoked successfully."
      );

      await loadInvitations();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to revoke invitation."
      );
    } finally {
      setRevoking(null);
    }
  };

  const formatDate = (date?: string | null) => {
    if (!date) return "—";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "—"
      : parsed.toLocaleString();
  };

  const pendingCount = invitations.filter(
    (item) => item.status === "PENDING"
  ).length;

  const acceptedCount = invitations.filter(
    (item) => item.status === "ACCEPTED"
  ).length;

  const revokedCount = invitations.filter(
    (item) => item.status === "REVOKED"
  ).length;

  const expiredCount = invitations.filter(
    (item) => item.status === "EXPIRED"
  ).length;

  return (
    <DashboardLayout>
      <div className="space-y-6">

        <div>
          <p className="text-sm font-semibold text-blue-600">
            TEAM MANAGEMENT
          </p>

          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Invitations
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Invite people to join your organization and manage invitations.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {success}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Pending</p>
            <p className="mt-2 text-3xl font-bold text-amber-600">
              {pendingCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Accepted</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {acceptedCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Revoked</p>
            <p className="mt-2 text-3xl font-bold text-red-600">
              {revokedCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm text-gray-500">Expired</p>
            <p className="mt-2 text-3xl font-bold text-gray-600">
              {expiredCount}
            </p>
          </div>

        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">

          <h2 className="text-lg font-bold text-gray-900">
            Create Invitation
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            An invitation email with a secure acceptance link
            will be sent to the selected email address.
          </p>

          <form
            onSubmit={createInvitation}
            className="mt-5 grid gap-4 sm:grid-cols-3"
          >

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Email Address
              </label>

              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="person@example.com"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Assign Role
              </label>

              <select
                value={role}
                onChange={(event) =>
                  setRole(event.target.value as InvitationRole)
                }
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
              >
                {roles.map((item) => (
                  <option key={item} value={item}>
                    {item.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {creating ? "Sending Email..." : "Send Invitation"}
              </button>
            </div>

          </form>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white">

          <div className="flex items-center justify-between border-b border-gray-100 p-5">

            <div>
              <h2 className="text-lg font-bold text-gray-900">
                All Invitations
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                {invitations.length} invitation records
              </p>
            </div>

            <button
              onClick={loadInvitations}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Refresh
            </button>

          </div>

          {loading ? (
            <div className="p-10 text-center text-gray-500">
              Loading invitations...
            </div>
          ) : invitations.length === 0 ? (
            <div className="p-10 text-center text-gray-500">
              No invitations created yet.
            </div>
          ) : (
            <div className="overflow-x-auto">

              <table className="w-full min-w-[850px] text-left text-sm">

                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-4">Email</th>
                    <th className="px-5 py-4">Role</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Created</th>
                    <th className="px-5 py-4">Expires</th>
                    <th className="px-5 py-4">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">

                  {invitations.map((invitation) => (
                    <tr
                      key={invitation.id}
                      className="hover:bg-gray-50"
                    >

                      <td className="px-5 py-4 font-medium text-gray-900">
                        {invitation.email}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {invitation.role.replaceAll("_", " ")}
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                          {invitation.status}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-gray-500">
                        {formatDate(invitation.createdAt)}
                      </td>

                      <td className="px-5 py-4 text-gray-500">
                        {formatDate(invitation.expiresAt)}
                      </td>

                      <td className="px-5 py-4">
                        {invitation.status === "PENDING" && (
                          <button
                            onClick={() =>
                              revokeInvitation(invitation.id)
                            }
                            disabled={revoking === invitation.id}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            {revoking === invitation.id
                              ? "Revoking..."
                              : "Revoke"}
                          </button>
                        )}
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
