import dotenv from "dotenv";
import path from "path";
import bcrypt from "bcryptjs";
import { pool } from "../config/database";

dotenv.config({
  path: path.resolve(process.cwd(), ".env"),
});

async function setupOwner() {
  const name = process.env.INITIAL_OWNER_NAME;
  const email = process.env.INITIAL_OWNER_EMAIL;
  const password = process.env.INITIAL_OWNER_PASSWORD;
  const orgName = process.env.INITIAL_ORG_NAME;
  const orgSlug = process.env.INITIAL_ORG_SLUG;

  if (!name || !email || !password || !orgName || !orgSlug) {
    throw new Error("Owner setup variables are missing from backend/.env");
  }

  if (password.length < 12) {
    throw new Error("Owner password must contain at least 12 characters.");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingUser = await client.query(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );

    const existingOrg = await client.query(
      "SELECT id FROM organizations WHERE slug = $1",
      [orgSlug]
    );

    if (existingUser.rowCount || existingOrg.rowCount) {
      throw new Error(
        "Owner email or organization already exists. Setup stopped to prevent duplicates."
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const organization = await client.query(
      `INSERT INTO organizations (name, slug)
       VALUES ($1, $2)
       RETURNING id`,
      [orgName, orgSlug]
    );

    const user = await client.query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [name, email, passwordHash]
    );

    const membership = await client.query(
      `INSERT INTO organization_memberships
       (organization_id, user_id, role)
       VALUES ($1, $2, 'OWNER')
       RETURNING id`,
      [organization.rows[0].id, user.rows[0].id]
    );

    await client.query("COMMIT");

    console.log("Owner setup completed successfully!");
    console.log("Organization:", orgName);
    console.log("Owner email:", email);
    console.log("Role: OWNER");
    console.log("Membership ID:", membership.rows[0].id);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

setupOwner()
  .catch((error) => {
    console.error("Owner setup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });