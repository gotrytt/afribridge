import "server-only";
import { Pool } from "pg";
const globalForPg = globalThis as unknown as { pgPool?: Pool };
const connectionString = process.env.DATABASE_URL;
export const pool = globalForPg.pgPool ?? new Pool({
  connectionString,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
  ssl: connectionString?.includes("neon.tech") || connectionString?.includes("sslmode=require")
    ? { rejectUnauthorized: true }
    : undefined,
});
if (process.env.NODE_ENV !== "production") globalForPg.pgPool = pool;
