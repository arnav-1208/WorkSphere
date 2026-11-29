
import { Request, Response } from "express";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";

const VALID_ROLES = [
  "ADMIN",
  "PROJECT_MANAGER",
  "MEMBER",
  "AUDITOR",
] as const;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isValidUUID = (value: unknown): value is string =>
  typeof value === "string" && UUID_REGEX.test(value);

// GET /api/organizations/me
export const getOrganization = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         name,
         slug,
         created_at AS "createdAt"
       FROM organizations
       WHERE id = $1`,
      [organizationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    return res.status(200).json({
      success: true,
      organization: result.rows[0],
    });
  } catch (error) {
    console.error("Get organization error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch organization",
    });
  }
};

// PATCH /api/organizations/me
export const updateOrganization = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const currentRole = req.auth?.role;
    const { name } = req.body;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (currentRole !== "OWNER" && currentRole !== "ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions",
      });
    }

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Organization name must contain 2 to 100 characters",
      });
    }

    const previousResult = await pool.query(
      `SELECT name
       FROM organizations
       WHERE id = $1`,
      [organizationId]
    );

    if (previousResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }

    const previousName = previousResult.rows[0].name;

    const result = await pool.query(
      `UPDATE organizations
       SET name = $1
       WHERE id = $2
       RETURNING
         id,
         name,
         slug,
         created_at AS "createdAt"`,
      [name.trim(), organizationId]
    );

    const organization = result.rows[0];

    if (previousName !== organization.name) {
      await recordActivity({
        organizationId,
        actorId: membershipId,
        entityType: "ORGANIZATION",
        entityId: organization.id,
        action: "ORGANIZATION_UPDATED",
        details: {
          previousName,
          updatedName: organization.name,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Organization updated successfully",
      organization,
    });
  } catch (error) {
    console.error("Update organization error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update organization",
    });
  }
};

// GET /api/organizations/members
export const getOrganizationMembers = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const result = await pool.query(
      `SELECT
         om.id AS "membershipId",
         u.id AS "userId",
         u.full_name AS "fullName",
         u.email,
         om.role,
         om.created_at AS "joinedAt"
       FROM organization_memberships om
       INNER JOIN users u ON u.id = om.user_id
       WHERE om.organization_id = $1
       ORDER BY om.created_at ASC`,
      [organizationId]
    );

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      members: result.rows,
    });
  } catch (error) {
    console.error("Get organization members error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch organization members",
    });
  }
};

// PATCH /api/organizations/members/:membershipId/role
export const updateMemberRole = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const actorMembershipId = req.auth?.membershipId;
    const currentRole = req.auth?.role;
    const { membershipId } = req.params;
    const { role } = req.body;

    if (!organizationId || !actorMembershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    if (currentRole !== "OWNER") {
      return res.status(403).json({
        success: false,
        message: "Only the organization owner can change member roles",
      });
    }

    if (!isValidUUID(membershipId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid membership ID",
      });
    }

    if (
      typeof role !== "string" ||
      !(VALID_ROLES as readonly string[]).includes(role)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid member role",
      });
    }

    const previousResult = await pool.query(
      `SELECT id, user_id, role
       FROM organization_memberships
       WHERE id = $1
         AND organization_id = $2
         AND role <> 'OWNER'`,
      [membershipId, organizationId]
    );

    if (previousResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Member not found or owner role cannot be changed",
      });
    }

    const previousMember = previousResult.rows[0];

    const result = await pool.query(
      `UPDATE organization_memberships
       SET role = $1
       WHERE id = $2
         AND organization_id = $3
         AND role <> 'OWNER'
       RETURNING
         id AS "membershipId",
         user_id AS "userId",
         role`,
      [role, membershipId, organizationId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Member not found or owner role cannot be changed",
      });
    }

    const updatedMember = result.rows[0];

    if (previousMember.role !== updatedMember.role) {
      await recordActivity({
        organizationId,
        actorId: actorMembershipId,
        entityType: "ORGANIZATION_MEMBER",
        entityId: updatedMember.membershipId,
        action: "MEMBER_ROLE_UPDATED",
        details: {
          userId: updatedMember.userId,
          previousRole: previousMember.role,
          updatedRole: updatedMember.role,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Member role updated successfully",
      member: updatedMember,
    });
  } catch (error) {
    console.error("Update member role error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update member role",
    });
  }
};
