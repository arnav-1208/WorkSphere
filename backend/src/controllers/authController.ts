
import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { pool } from "../config/database";
import { sendEmail } from "../services/emailService";

const JWT_ISSUER = "worksphere-api";
const JWT_AUDIENCE = "worksphere-client";

const RESET_TOKEN_EXPIRY_MINUTES = 30;

function getFrontendUrl(): string {
  return (
    process.env.APP_URL ||
    process.env.FRONTEND_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");
}

function passwordResetResponse(res: Response) {
  return res.status(200).json({
    success: true,
    message:
      "If an account exists with that email, a password reset link will be sent.",
  });
}

// LOGIN
export async function login(req: Request, res: Response) {
  try {
    const { email, password, organizationSlug } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const secret = process.env.JWT_SECRET;

    if (!secret) {
      return res.status(500).json({
        success: false,
        message: "Authentication configuration error.",
      });
    }

    const userResult = await pool.query(
      `SELECT id, full_name, email, password_hash
       FROM users
       WHERE LOWER(email) = LOWER($1)`,
      [email.trim()]
    );

    console.log(
      "LOGIN USER FOUND:",
      userResult.rows.length === 1
    );

    if (userResult.rows.length !== 1) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = userResult.rows[0];

    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    console.log(
      "LOGIN PASSWORD MATCH:",
      passwordMatches
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const memberships = await pool.query(
      `SELECT
         m.id AS membership_id,
         m.organization_id,
         m.role,
         o.name AS organization_name,
         o.slug AS organization_slug
       FROM organization_memberships m
       JOIN organizations o
         ON o.id = m.organization_id
       WHERE m.user_id = $1
       ORDER BY o.name`,
      [user.id]
    );

    if (memberships.rows.length === 0) {
      return res.status(403).json({
        success: false,
        message: "No organization membership found.",
      });
    }

    let membership;

    if (organizationSlug !== undefined) {
      if (typeof organizationSlug !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid organization slug.",
        });
      }

      membership = memberships.rows.find(
        (item) => item.organization_slug === organizationSlug
      );

      if (!membership) {
        return res.status(403).json({
          success: false,
          message: "You do not belong to this organization.",
        });
      }
    } else {
      if (memberships.rows.length > 1) {
        return res.status(409).json({
          success: false,
          message: "Select an organization to continue.",
          organizations: memberships.rows.map((item) => ({
            name: item.organization_name,
            slug: item.organization_slug,
            role: item.role,
          })),
        });
      }

      membership = memberships.rows[0];
    }

    const token = jwt.sign(
      {
        organizationId: membership.organization_id,
        membershipId: membership.membership_id,
        role: membership.role,
      },
      secret,
      {
        subject: user.id,
        expiresIn: "1h",
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
      },
      organization: {
        id: membership.organization_id,
        name: membership.organization_name,
        slug: membership.organization_slug,
        role: membership.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "An unexpected error occurred during login.",
    });
  }
}

// FORGOT PASSWORD
export async function forgotPassword(
  req: Request,
  res: Response
) {
  try {
    const { email } = req.body || {};

    if (
      typeof email !== "string" ||
      !email.trim() ||
      email.length > 254
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid email address is required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const userResult = await pool.query(
      `SELECT id, full_name, email
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [normalizedEmail]
    );

    // Do not reveal whether an account exists.
    if (userResult.rows.length === 0) {
      return passwordResetResponse(res);
    }

    const user = userResult.rows[0];

    const rawToken = crypto.randomBytes(32).toString("hex");

    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    await pool.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1
         AND used_at IS NULL`,
      [user.id]
    );

    await pool.query(
      `INSERT INTO password_reset_tokens
       (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 minute'))`,
      [user.id, tokenHash, RESET_TOKEN_EXPIRY_MINUTES]
    );

    const resetLink =
      `${getFrontendUrl()}/reset-password?token=${rawToken}`;

    try {
      await sendEmail({
        to: user.email,
        subject: "Reset your WorkSphere password",
        text:
          `Hello ${user.full_name},\n\n` +
          `We received a request to reset your WorkSphere password.\n\n` +
          `Use this link within 30 minutes:\n${resetLink}\n\n` +
          `If you did not request this, you can ignore this email.`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#1e293b">
            <h2>Reset your WorkSphere password</h2>
            <p>Hello ${String(user.full_name).replace(/[&<>"']/g, (c) => ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;"
            }[c] || c))},</p>
            <p>We received a request to reset your password.</p>
            <p>
              <a href="${resetLink}"
                 style="display:inline-block;background:#4f46e5;color:white;padding:12px 22px;text-decoration:none;border-radius:8px">
                Reset Password
              </a>
            </p>
            <p>This link expires in 30 minutes and can only be used once.</p>
            <p>If you did not request this, you can safely ignore this email.</p>
            <p>WorkSphere Team</p>
          </div>
        `,
      });
    } catch (emailError) {
      console.error(
        "Password reset email delivery failed:",
        emailError
      );

      await pool.query(
        `UPDATE password_reset_tokens
         SET used_at = NOW()
         WHERE token_hash = $1
           AND used_at IS NULL`,
        [tokenHash]
      );
    }

    return passwordResetResponse(res);
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process the password reset request.",
    });
  }
}

// RESET PASSWORD
export async function resetPassword(
  req: Request,
  res: Response
) {
  const { token, password } = req.body || {};

  if (
    typeof token !== "string" ||
    !/^[a-f0-9]{64}$/i.test(token) ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return res.status(400).json({
      success: false,
      message:
        "A valid reset token and password of 8 to 128 characters are required.",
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

    const tokenResult = await client.query(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = $1
         AND used_at IS NULL
         AND expires_at > NOW()
       FOR UPDATE`,
      [tokenHash]
    );

    if (tokenResult.rows.length !== 1) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset link.",
      });
    }

    const resetRecord = tokenResult.rows[0];

    const passwordHash = await bcrypt.hash(password, 12);

    await client.query(
      `UPDATE users
       SET password_hash = $1
       WHERE id = $2`,
      [passwordHash, resetRecord.user_id]
    );

    // Consume this token and invalidate all other outstanding tokens.
    await client.query(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = $1
         AND used_at IS NULL`,
      [resetRecord.user_id]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: "Password has been reset successfully.",
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => undefined);
    }

    console.error("Reset password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reset password.",
    });
  } finally {
    client?.release();
  }
}
