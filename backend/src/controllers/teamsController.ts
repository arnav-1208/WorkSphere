
import { Request, Response } from "express";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";

const isUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// GET /api/teams
export async function getTeams(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const result = await pool.query(
      `SELECT
         t.id,
         t.organization_id,
         t.name,
         t.created_at,
         COUNT(tm.membership_id)::integer AS member_count
       FROM teams t
       LEFT JOIN team_members tm
         ON tm.team_id = t.id
        AND tm.organization_id = t.organization_id
       WHERE t.organization_id = $1
       GROUP BY t.id
       ORDER BY t.created_at DESC`,
      [req.auth.organizationId]
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      teams: result.rows,
    });
  } catch (error) {
    console.error("Get teams error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch teams" });
  }
}

// GET /api/teams/:id
export async function getTeamById(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.id)) {
      res.status(400).json({ success: false, message: "Invalid team ID" });
      return;
    }

    const result = await pool.query(
      `SELECT
         t.id,
         t.organization_id,
         t.name,
         t.created_at,
         COUNT(tm.membership_id)::integer AS member_count
       FROM teams t
       LEFT JOIN team_members tm
         ON tm.team_id = t.id
        AND tm.organization_id = t.organization_id
       WHERE t.id = $1 AND t.organization_id = $2
       GROUP BY t.id`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Team not found" });
      return;
    }

    const members = await pool.query(
      `SELECT
         tm.membership_id,
         om.user_id,
         om.role,
         u.name,
         u.email
       FROM team_members tm
       JOIN organization_memberships om
         ON om.id = tm.membership_id
        AND om.organization_id = tm.organization_id
       JOIN users u ON u.id = om.user_id
       WHERE tm.team_id = $1 AND tm.organization_id = $2
       ORDER BY u.name`,
      [req.params.id, req.auth.organizationId]
    );

    res.status(200).json({
      success: true,
      team: result.rows[0],
      members: members.rows,
    });
  } catch (error) {
    console.error("Get team error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch team" });
  }
}

// POST /api/teams
export async function createTeam(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({ success: false, message: "Team name is required" });
      return;
    }

    const result = await pool.query(
      `INSERT INTO teams (organization_id, name)
       VALUES ($1, $2)
       RETURNING id, organization_id, name, created_at`,
      [req.auth.organizationId, name.trim()]
    );

    const team = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TEAM",
      entityId: team.id,
      action: "TEAM_CREATED",
      details: {
        name: team.name,
      },
    });

    res.status(201).json({
      success: true,
      message: "Team created successfully",
      team,
    });
  } catch (error) {
    console.error("Create team error:", error);
    res.status(500).json({ success: false, message: "Failed to create team" });
  }
}

// PATCH /api/teams/:id
export async function updateTeam(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.id)) {
      res.status(400).json({ success: false, message: "Invalid team ID" });
      return;
    }

    const { name } = req.body;

    if (typeof name !== "string" || !name.trim()) {
      res.status(400).json({
        success: false,
        message: "A non-empty team name is required",
      });
      return;
    }

    const previousResult = await pool.query(
      `SELECT id, name
       FROM teams
       WHERE id = $1 AND organization_id = $2`,
      [req.params.id, req.auth.organizationId]
    );

    if (previousResult.rows.length === 0) {
      res.status(404).json({ success: false, message: "Team not found" });
      return;
    }

    const previousTeam = previousResult.rows[0];

    const result = await pool.query(
      `UPDATE teams
       SET name = $1
       WHERE id = $2 AND organization_id = $3
       RETURNING id, organization_id, name, created_at`,
      [name.trim(), req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Team not found" });
      return;
    }

    const team = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TEAM",
      entityId: team.id,
      action: "TEAM_UPDATED",
      details: {
        previousName: previousTeam.name,
        updatedName: team.name,
      },
    });

    res.status(200).json({
      success: true,
      message: "Team updated successfully",
      team,
    });
  } catch (error) {
    console.error("Update team error:", error);
    res.status(500).json({ success: false, message: "Failed to update team" });
  }
}

// DELETE /api/teams/:id
export async function deleteTeam(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.id)) {
      res.status(400).json({ success: false, message: "Invalid team ID" });
      return;
    }

    const result = await pool.query(
      `DELETE FROM teams
       WHERE id = $1 AND organization_id = $2
       RETURNING id, name`,
      [req.params.id, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Team not found" });
      return;
    }

    const deletedTeam = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TEAM",
      entityId: deletedTeam.id,
      action: "TEAM_DELETED",
      details: {
        name: deletedTeam.name,
      },
    });

    res.status(200).json({
      success: true,
      message: "Team deleted successfully",
    });
  } catch (error) {
    console.error("Delete team error:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23503"
    ) {
      res.status(409).json({
        success: false,
        message: "Remove team members before deleting this team",
      });
      return;
    }

    res.status(500).json({ success: false, message: "Failed to delete team" });
  }
}

// POST /api/teams/:id/members
export async function addTeamMember(req: Request, res: Response): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.id)) {
      res.status(400).json({ success: false, message: "Invalid team ID" });
      return;
    }

    const { membershipId } = req.body;

    if (!isUuid(membershipId)) {
      res.status(400).json({
        success: false,
        message: "A valid membershipId is required",
      });
      return;
    }

    const result = await pool.query(
      `INSERT INTO team_members (organization_id, team_id, membership_id)
       SELECT $1, t.id, om.id
       FROM teams t
       JOIN organization_memberships om
         ON om.id = $3 AND om.organization_id = t.organization_id
       WHERE t.id = $2 AND t.organization_id = $1
       RETURNING organization_id, team_id, membership_id`,
      [req.auth.organizationId, req.params.id, membershipId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        message: "Team or organization member not found",
      });
      return;
    }

    const addedMember = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TEAM",
      entityId: addedMember.team_id,
      action: "TEAM_MEMBER_ADDED",
      details: {
        membershipId: addedMember.membership_id,
      },
    });

    res.status(201).json({
      success: true,
      message: "Member added to team successfully",
      membership: addedMember,
    });
  } catch (error) {
    console.error("Add team member error:", error);

    if (typeof error === "object" && error !== null && "code" in error) {
      if (error.code === "23505") {
        res.status(409).json({
          success: false,
          message: "This member is already in the team",
        });
        return;
      }

      if (error.code === "23503") {
        res.status(400).json({
          success: false,
          message: "Invalid team or organization membership",
        });
        return;
      }
    }

    res.status(500).json({ success: false, message: "Failed to add team member" });
  }
}

// DELETE /api/teams/:id/members/:membershipId
export async function removeTeamMember(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (!req.auth) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!isUuid(req.params.id) || !isUuid(req.params.membershipId)) {
      res.status(400).json({
        success: false,
        message: "Invalid team or membership ID",
      });
      return;
    }

    const result = await pool.query(
      `DELETE FROM team_members
       WHERE team_id = $1
         AND membership_id = $2
         AND organization_id = $3
       RETURNING team_id, membership_id`,
      [req.params.id, req.params.membershipId, req.auth.organizationId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, message: "Team membership not found" });
      return;
    }

    const removedMember = result.rows[0];

    await recordActivity({
      organizationId: req.auth.organizationId,
      actorId: req.auth.membershipId,
      entityType: "TEAM",
      entityId: removedMember.team_id,
      action: "TEAM_MEMBER_REMOVED",
      details: {
        membershipId: removedMember.membership_id,
      },
    });

    res.status(200).json({
      success: true,
      message: "Member removed from team successfully",
    });
  } catch (error) {
    console.error("Remove team member error:", error);
    res.status(500).json({ success: false, message: "Failed to remove team member" });
  }
}
