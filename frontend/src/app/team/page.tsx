
"use client";

import { useEffect, useMemo, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";

interface TeamRecord {
  id: string;
  organization_id: string;
  name: string;
  created_at: string;
  member_count: number;
}

interface TeamMember {
  membership_id: string;
  user_id: string;
  role: string;
  name: string;
  email: string;
}

interface OrganizationMember {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  role: string;
  joinedAt: string;
}

interface TeamsResponse {
  success: boolean;
  count: number;
  teams: TeamRecord[];
}

interface TeamDetailsResponse {
  success: boolean;
  team: TeamRecord;
  members: TeamMember[];
}

interface MembersResponse {
  success: boolean;
  count: number;
  members: OrganizationMember[];
}

export default function TeamsPage() {
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [organizationMembers, setOrganizationMembers] = useState<
    OrganizationMember[]
  >([]);
  const [selectedTeam, setSelectedTeam] = useState<TeamRecord | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState("");

  async function loadTeams() {
    setLoading(true);
    setError("");

    try {
      const [teamResponse, memberResponse] = await Promise.all([
        apiRequest<TeamsResponse>("/teams"),
        apiRequest<MembersResponse>("/organizations/members"),
      ]);

      setTeams(teamResponse.teams || []);
      setOrganizationMembers(memberResponse.members || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load teams."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTeams();
  }, []);

  async function openTeamDetails(team: TeamRecord) {
    setSelectedTeam(team);
    setTeamMembers([]);
    setSelectedMemberId("");
    setDetailsLoading(true);
    setError("");

    try {
      const response = await apiRequest<TeamDetailsResponse>(
        `/teams/${team.id}`
      );

      setSelectedTeam(response.team);
      setTeamMembers(response.members || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load team members."
      );
    } finally {
      setDetailsLoading(false);
    }
  }

  const filteredTeams = useMemo(() => {
    return teams.filter((team) =>
      team.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [teams, search]);

  function openCreateForm() {
    setEditingId(null);
    setTeamName("");
    setShowForm(true);
    setError("");
  }

  function openEditForm(team: TeamRecord) {
    setEditingId(team.id);
    setTeamName(team.name);
    setShowForm(true);
    setError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!teamName.trim()) {
      setError("Team name is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      if (editingId) {
        await apiRequest(`/teams/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify({ name: teamName.trim() }),
        });
      } else {
        await apiRequest("/teams", {
          method: "POST",
          body: JSON.stringify({ name: teamName.trim() }),
        });
      }

      setShowForm(false);
      setEditingId(null);
      setTeamName("");
      await loadTeams();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save team."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteTeam(team: TeamRecord) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${team.name}"?`
    );

    if (!confirmed) return;

    setError("");

    try {
      await apiRequest(`/teams/${team.id}`, {
        method: "DELETE",
      });

      if (selectedTeam?.id === team.id) {
        setSelectedTeam(null);
        setTeamMembers([]);
      }

      await loadTeams();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete team."
      );
    }
  }

  async function addMember() {
    if (!selectedTeam || !selectedMemberId) {
      setError("Please select a member.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await apiRequest(`/teams/${selectedTeam.id}/members`, {
        method: "POST",
        body: JSON.stringify({
          membershipId: selectedMemberId,
        }),
      });

      setSelectedMemberId("");
      await openTeamDetails(selectedTeam);
      await loadTeams();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add team member."
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeMember(member: TeamMember) {
    if (!selectedTeam) return;

    const confirmed = window.confirm(
      `Remove ${member.name} from ${selectedTeam.name}?`
    );

    if (!confirmed) return;

    setError("");

    try {
      await apiRequest(
        `/teams/${selectedTeam.id}/members/${member.membership_id}`,
        {
          method: "DELETE",
        }
      );

      await openTeamDetails(selectedTeam);
      await loadTeams();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to remove member."
      );
    }
  }

  const availableMembers = organizationMembers.filter(
    (member) =>
      !teamMembers.some(
        (teamMember) => teamMember.membership_id === member.membershipId
      )
  );

  const totalMembers = teams.reduce(
    (total, team) => total + Number(team.member_count || 0),
    0
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Teams</h1>
            <p className="mt-1 text-sm text-gray-500">
              Create teams and manage organization members.
            </p>
          </div>

          <button
            onClick={openCreateForm}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            + Create Team
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Teams</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {teams.length}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Team Memberships</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {totalMembers}
            </p>
          </div>
        </div>

        {showForm && (
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">
              {editingId ? "Edit Team" : "Create New Team"}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Team Name *
                </label>

                <input
                  required
                  value={teamName}
                  onChange={(event) => setTeamName(event.target.value)}
                  placeholder="Enter team name"
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Team"
                      : "Create Team"}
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

        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-gray-900">All Teams</h2>
              <p className="mt-1 text-xs text-gray-500">
                {filteredTeams.length} team(s) found
              </p>
            </div>

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search teams..."
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm outline-none focus:border-blue-500"
            />
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Loading teams...
            </div>
          ) : filteredTeams.length === 0 ? (
            <div className="p-10 text-center text-sm text-gray-500">
              No teams found. Create your first team.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-5 py-3">Team Name</th>
                    <th className="px-5 py-3">Members</th>
                    <th className="px-5 py-3">Created</th>
                    <th className="px-5 py-3">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredTeams.map((team) => (
                    <tr key={team.id} className="hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 font-bold text-blue-700">
                            {team.name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-gray-900">
                            {team.name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {team.member_count || 0} members
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {new Date(team.created_at).toLocaleDateString()}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap gap-3">
                          <button
                            onClick={() => openTeamDetails(team)}
                            className="font-medium text-indigo-600 hover:text-indigo-800"
                          >
                            Members
                          </button>

                          <button
                            onClick={() => openEditForm(team)}
                            className="font-medium text-blue-600 hover:text-blue-800"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => deleteTeam(team)}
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

        {selectedTeam && (
          <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {selectedTeam.name} — Members
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Manage members assigned to this team.
                </p>
              </div>

              <button
                onClick={() => {
                  setSelectedTeam(null);
                  setTeamMembers([]);
                  setError("");
                }}
                className="text-sm font-medium text-gray-500 hover:text-gray-900"
              >
                Close
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="flex flex-col gap-3 sm:flex-row">
                <select
                  value={selectedMemberId}
                  onChange={(event) =>
                    setSelectedMemberId(event.target.value)
                  }
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="">Select organization member</option>
                  {availableMembers.map((member) => (
                    <option
                      key={member.membershipId}
                      value={member.membershipId}
                    >
                      {member.fullName} — {member.role}
                    </option>
                  ))}
                </select>

                <button
                  onClick={addMember}
                  disabled={saving || !selectedMemberId || detailsLoading}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Adding..." : "+ Add Member"}
                </button>
              </div>

              {detailsLoading ? (
                <div className="p-6 text-center text-sm text-gray-500">
                  Loading team members...
                </div>
              ) : teamMembers.length === 0 ? (
                <div className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-500">
                  No members in this team yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[550px] text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                      <tr>
                        <th className="px-4 py-3">Member</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Action</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {teamMembers.map((member) => (
                        <tr
                          key={member.membership_id}
                          className="hover:bg-gray-50"
                        >
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {member.name}
                          </td>

                          <td className="px-4 py-3 text-gray-600">
                            {member.email}
                          </td>

                          <td className="px-4 py-3 text-gray-600">
                            {member.role}
                          </td>

                          <td className="px-4 py-3">
                            <button
                              onClick={() => removeMember(member)}
                              className="font-medium text-red-600 hover:text-red-800"
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
