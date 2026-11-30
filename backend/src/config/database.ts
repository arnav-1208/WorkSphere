
import { Pool } from "pg";
import dotenv from "dotenv";
import path from "path";

dotenv.config({
  path: path.resolve(process.cwd(), ".env"),
});

const databaseUrl = process.env.DATABASE_URL;
console.log("DATABASE_URL available:", Boolean(databaseUrl));

const pool = databaseUrl
  ? new Pool({
      connectionString: databaseUrl,
      ssl: {
        rejectUnauthorized: false,
      },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    })
  : (() => {
      if (!process.env.DB_PASSWORD) {
        throw new Error("DB_PASSWORD is missing from backend/.env");
      }

      return new Pool({
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER || "postgres",
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || "worksphere",
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });
    })();

pool.on("connect", () => {
  console.log("Database connection established.");
});

pool.on("error", (error) => {
  console.error("Unexpected database error:", error);
});

export { pool };
