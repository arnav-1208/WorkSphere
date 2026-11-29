
import { pool } from "../config/database";
import { sendEmail } from "./emailService";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export async function sendMembershipNotificationEmail(
  organizationId: string,
  membershipId: string,
  title: string,
  message: string
): Promise<void> {
  const result = await pool.query(
    `SELECT u.email, u.full_name
     FROM organization_memberships om
     JOIN users u ON u.id = om.user_id
     WHERE om.organization_id = $1
       AND om.id = $2
     LIMIT 1`,
    [organizationId, membershipId]
  );

  if (result.rows.length === 0) {
    throw new Error("Notification recipient email was not found.");
  }

  const recipient = result.rows[0];

  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeName = escapeHtml(recipient.full_name);

  await sendEmail({
    to: recipient.email,
    subject: `[WorkSphere] ${title.replace(/[\r\n]+/g, " ")}`,
    text:
      `Hello ${recipient.full_name},\n\n` +
      `${title}\n\n${message}\n\n` +
      "You received this notification from WorkSphere.",
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#1e293b">
        <h2 style="color:#4f46e5">WorkSphere Notification</h2>
        <p>Hello ${safeName},</p>
        <h3>${safeTitle}</h3>
        <p>${safeMessage}</p>
        <hr style="border:0;border-top:1px solid #e2e8f0;margin:24px 0"/>
        <p style="font-size:12px;color:#64748b">
          You received this notification from WorkSphere.
        </p>
      </div>
    `,
  });
}
