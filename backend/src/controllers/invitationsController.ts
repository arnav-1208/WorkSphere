
import { Request, Response } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { pool } from "../config/database";
import { recordActivity } from "../services/activityLogService";
import { sendEmail } from "../services/emailService";

const VALID_ROLES = [
  "ADMIN",
  "PROJECT_MANAGER",
  "MEMBER",
  "AUDITOR",
];

const INVITATION_EXPIRY_DAYS = 7;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] || character;
  });
}

function getAppUrl(): string {
  return (
    process.env.APP_URL ||
    process.env.FRONTEND_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

// ==========================================
// CREATE ORGANIZATION INVITATION
// POST /api/invitations
// ==========================================

export const createInvitation = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const currentRole = req.auth?.role;

    const { email, role } = req.body || {};

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (
      currentRole !== "OWNER" &&
      currentRole !== "ADMIN"
    ) {
      return res.status(403).json({
        success: false,
        message:
          "Only organization owners and admins can invite members.",
      });
    }

    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid email address is required.",
      });
    }

    const invitationRole = role || "MEMBER";

    if (
      typeof invitationRole !== "string" ||
      !VALID_ROLES.includes(invitationRole)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid invitation role.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check existing user.
    const existingUser = await pool.query(
      `SELECT id
       FROM users
       WHERE LOWER(email) = $1`,
      [normalizedEmail]
    );

    if (existingUser.rowCount && existingUser.rowCount > 0) {
      const existingMembership = await pool.query(
        `SELECT id
         FROM organization_memberships
         WHERE organization_id = $1
           AND user_id = $2`,
        [organizationId, existingUser.rows[0].id]
      );

      if (
        existingMembership.rowCount &&
        existingMembership.rowCount > 0
      ) {
        return res.status(409).json({
          success: false,
          message:
            "User is already a member of this organization.",
        });
      }
    }

    // Generate secure invitation token.
    const token = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const expiresAt = new Date(
      Date.now() +
        INVITATION_EXPIRY_DAYS * 24 * 60 * 60 * 1000
    );

    // Get organization name.
    const organizationResult = await pool.query(
      `SELECT name
       FROM organizations
       WHERE id = $1`,
      [organizationId]
    );

    if (organizationResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Organization not found.",
      });
    }

    const organizationName =
      organizationResult.rows[0].name;

    // Save invitation.
    const result = await pool.query(
      `INSERT INTO organization_invitations
        (
          organization_id,
          email,
          role,
          token_hash,
          invited_by,
          expires_at
        )
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (organization_id, email)
       DO UPDATE SET
         role = EXCLUDED.role,
         token_hash = EXCLUDED.token_hash,
         invited_by = EXCLUDED.invited_by,
         expires_at = EXCLUDED.expires_at,
         status = 'PENDING',
         accepted_at = NULL
       RETURNING
         id,
         email,
         role,
         status,
         expires_at AS "expiresAt",
         created_at AS "createdAt"`,
      [
        organizationId,
        normalizedEmail,
        invitationRole,
        tokenHash,
        membershipId,
        expiresAt,
      ]
    );

    const invitation = result.rows[0];

    // Generate acceptance URL.
    const invitationLink =
      `${getAppUrl()}/accept-invitation?token=${encodeURIComponent(token)}`;

    const safeOrganizationName =
      escapeHtml(organizationName);

    const safeRole = escapeHtml(invitationRole);

    // Send invitation email.
    try {
      await sendEmail({
        to: normalizedEmail,

        subject:
          `You're invited to join ${organizationName} on WorkSphere`,

        text: `
Hello,

You have been invited to join ${organizationName} on WorkSphere.

Assigned role: ${invitationRole}

Accept your invitation using this link:

${invitationLink}

This invitation expires in ${INVITATION_EXPIRY_DAYS} days.

If you did not expect this invitation, you can ignore this email.

Regards,
WorkSphere Team
        `.trim(),

        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#1f2937">

            <h2>You're invited to WorkSphere!</h2>

            <p>
              You have been invited to join
              <strong>${safeOrganizationName}</strong>.
            </p>

            <p>
              Assigned role:
              <strong>${safeRole}</strong>
            </p>

            <p style="margin:28px 0">
              <a
                href="${invitationLink}"
                style="display:inline-block;background:#2563eb;color:#ffffff;padding:13px 24px;text-decoration:none;border-radius:8px;font-weight:bold"
              >
                Accept Invitation
              </a>
            </p>

            <p>
              This invitation expires in
              ${INVITATION_EXPIRY_DAYS} days.
            </p>

            <p>
              If you did not expect this invitation,
              you can ignore this email.
            </p>

            <p>Regards,<br/>WorkSphere Team</p>

          </div>
        `,
      });
    } catch (emailError) {
      console.error(
        "Invitation email delivery failed:",
        emailError
      );

      await pool.query(
        `UPDATE organization_invitations
         SET status = 'REVOKED'
         WHERE id = $1
           AND organization_id = $2
           AND status = 'PENDING'`,
        [invitation.id, organizationId]
      );

      return res.status(502).json({
        success: false,
        message:
          "Invitation email could not be delivered. Please check email configuration and try again.",
      });
    }

    // Record activity.
    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "INVITATION",
      entityId: invitation.id,
      action: "INVITATION_CREATED",
      details: {
        email: invitation.email,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Invitation email sent successfully.",
      invitation,
    });

  } catch (error) {
    console.error("Create invitation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create invitation.",
    });
  }
};

// ==========================================
// GET ORGANIZATION INVITATIONS
// GET /api/invitations
// ==========================================

export const getInvitations = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const currentRole = req.auth?.role;

    if (!organizationId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (
      currentRole !== "OWNER" &&
      currentRole !== "ADMIN"
    ) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions.",
      });
    }

    const result = await pool.query(
      `SELECT
         id,
         email,
         role,
         status,
         expires_at AS "expiresAt",
         accepted_at AS "acceptedAt",
         created_at AS "createdAt"
       FROM organization_invitations
       WHERE organization_id = $1
       ORDER BY created_at DESC`,
      [organizationId]
    );

    return res.status(200).json({
      success: true,
      count: result.rowCount,
      invitations: result.rows,
    });

  } catch (error) {
    console.error("Get invitations error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch invitations.",
    });
  }
};

// ==========================================
// ACCEPT ORGANIZATION INVITATION
// POST /api/invitations/accept
// ==========================================

export const acceptInvitation = async (
  req: Request,
  res: Response
) => {
  const { token, fullName, password } = req.body || {};

  if (
    typeof token !== "string" ||
    typeof fullName !== "string" ||
    typeof password !== "string" ||
    fullName.trim().length < 2 ||
    fullName.trim().length > 100 ||
    password.length < 8
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Valid token, full name and password (minimum 8 characters) are required.",
    });
  }

  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  let client;

  try {
    client = await pool.connect();

    await client.query("BEGIN");

    const invitationResult = await client.query(
      `SELECT *
       FROM organization_invitations
       WHERE token_hash = $1
       FOR UPDATE`,
      [tokenHash]
    );

    if (invitationResult.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Invalid invitation token.",
      });
    }

    const invitation = invitationResult.rows[0];

    if (invitation.status !== "PENDING") {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Invitation is no longer pending.",
      });
    }

    if (new Date(invitation.expires_at) < new Date()) {
      await client.query(
        `UPDATE organization_invitations
         SET status = 'EXPIRED'
         WHERE id = $1`,
        [invitation.id]
      );

      await client.query("COMMIT");

      return res.status(400).json({
        success: false,
        message: "Invitation has expired.",
      });
    }

    // Check whether user already exists.
    const existingUser = await client.query(
      `SELECT id, password_hash
       FROM users
       WHERE LOWER(email) = $1
       FOR UPDATE`,
      [invitation.email.toLowerCase()]
    );

    let userId: string;

    if (existingUser.rowCount && existingUser.rowCount > 0) {
      const existingAccount = existingUser.rows[0];

      // Verify existing account password.
      const passwordMatches = await bcrypt.compare(
        password,
        existingAccount.password_hash
      );

      if (!passwordMatches) {
        await client.query("ROLLBACK");

        return res.status(401).json({
          success: false,
          message:
            "An account already exists with this email. Enter your existing account password to accept the invitation.",
        });
      }

      userId = existingAccount.id;

    } else {
      // Create new account.
      const passwordHash = await bcrypt.hash(password, 12);

      const userResult = await client.query(
        `INSERT INTO users
          (full_name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [
          fullName.trim(),
          invitation.email,
          passwordHash,
        ]
      );

      userId = userResult.rows[0].id;
    }

    // Create organization membership.
    const membershipResult = await client.query(
      `INSERT INTO organization_memberships
        (organization_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (organization_id, user_id) DO NOTHING
       RETURNING id`,
      [
        invitation.organization_id,
        userId,
        invitation.role,
      ]
    );

    if (membershipResult.rowCount === 0) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message:
          "User is already a member of this organization.",
      });
    }

    const newMembershipId =
      membershipResult.rows[0].id;

    // Get organization details.
    const organizationResult = await client.query(
      `SELECT name
       FROM organizations
       WHERE id = $1`,
      [invitation.organization_id]
    );

    const organizationName =
      organizationResult.rows[0]?.name ||
      "WorkSphere Organization";

    // Mark invitation accepted.
    await client.query(
      `UPDATE organization_invitations
       SET status = 'ACCEPTED',
           accepted_at = NOW()
       WHERE id = $1`,
      [invitation.id]
    );

    // Record activity in same transaction.
    await client.query(
      `INSERT INTO activity_logs
        (
          organization_id,
          actor_id,
          entity_type,
          entity_id,
          action,
          details
        )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        invitation.organization_id,
        newMembershipId,
        "INVITATION",
        invitation.id,
        "INVITATION_ACCEPTED",
        JSON.stringify({
          email: invitation.email,
          role: invitation.role,
          membershipId: newMembershipId,
        }),
      ]
    );

    await client.query("COMMIT");

    // Send acceptance confirmation email.
    // Email failure will not undo successful membership creation.
    try {
      await sendEmail({
        to: invitation.email,

        subject:
          `Welcome to ${organizationName} on WorkSphere`,

        text: `
Hello,

Your invitation to join ${organizationName} on WorkSphere has been accepted successfully.

Your assigned role is: ${invitation.role}

You can now log in to WorkSphere:

${getAppUrl()}/login

Regards,
WorkSphere Team
        `.trim(),

        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;padding:24px;color:#1f2937">

            <h2>Welcome to WorkSphere!</h2>

            <p>
              Your invitation to join
              <strong>${escapeHtml(organizationName)}</strong>
              has been accepted successfully.
            </p>

            <p>
              Your assigned role:
              <strong>${escapeHtml(invitation.role)}</strong>
            </p>

            <p>
              <a
                href="${getAppUrl()}/login"
                style="display:inline-block;background:#2563eb;color:#ffffff;padding:12px 22px;text-decoration:none;border-radius:8px"
              >
                Login to WorkSphere
              </a>
            </p>

            <p>Regards,<br/>WorkSphere Team</p>

          </div>
        `,
      });

    } catch (emailError) {
      console.error(
        "Invitation acceptance confirmation email failed:",
        emailError
      );
    }

    return res.status(200).json({
      success: true,
      message: "Invitation accepted successfully.",
      organizationId: invitation.organization_id,
      membershipId: newMembershipId,
    });

  } catch (error) {
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Invitation rollback error:",
          rollbackError
        );
      }
    }

    console.error("Accept invitation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to accept invitation.",
    });

  } finally {
    client?.release();
  }
};

// ==========================================
// REVOKE ORGANIZATION INVITATION
// DELETE /api/invitations/:id
// ==========================================

export const revokeInvitation = async (
  req: Request,
  res: Response
) => {
  try {
    const organizationId = req.auth?.organizationId;
    const membershipId = req.auth?.membershipId;
    const currentRole = req.auth?.role;

    const { id } = req.params;

    if (!organizationId || !membershipId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (
      currentRole !== "OWNER" &&
      currentRole !== "ADMIN"
    ) {
      return res.status(403).json({
        success: false,
        message: "Insufficient permissions.",
      });
    }

    const result = await pool.query(
      `UPDATE organization_invitations
       SET status = 'REVOKED'
       WHERE id = $1
         AND organization_id = $2
         AND status = 'PENDING'
       RETURNING id, email, role`,
      [id, organizationId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Pending invitation not found.",
      });
    }

    const revokedInvitation = result.rows[0];

    await recordActivity({
      organizationId,
      actorId: membershipId,
      entityType: "INVITATION",
      entityId: revokedInvitation.id,
      action: "INVITATION_REVOKED",
      details: {
        email: revokedInvitation.email,
        role: revokedInvitation.role,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Invitation revoked successfully.",
    });

  } catch (error) {
    console.error("Revoke invitation error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to revoke invitation.",
    });
  }
};
