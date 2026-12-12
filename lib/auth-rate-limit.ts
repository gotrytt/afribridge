import "server-only";
import { createHash } from "node:crypto";
import { pool } from "@/lib/db";

function keyFor(identifier: string, ip: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("NEXTAUTH_SECRET must be configured for production.");
  }
  return createHash("sha256")
    .update(`${secret || "local-development-only"}:${identifier.toLowerCase()}:${ip}`)
    .digest("hex");
}

export async function checkAuthRateLimit(
  identifier: string,
  ip: string,
  maxAttempts: number,
): Promise<boolean> {
  const key = keyFor(identifier, ip);
  const result = await pool.query<{ attempts: number }>(
    `INSERT INTO auth_rate_limits(key_hash,window_started_at,attempts)
     VALUES($1,now(),1)
     ON CONFLICT(key_hash) DO UPDATE SET
       attempts=CASE
         WHEN auth_rate_limits.window_started_at < now() - interval '15 minutes' THEN 1
         ELSE auth_rate_limits.attempts + 1
       END,
       window_started_at=CASE
         WHEN auth_rate_limits.window_started_at < now() - interval '15 minutes' THEN now()
         ELSE auth_rate_limits.window_started_at
       END
     RETURNING attempts`,
    [key],
  );
  return Number(result.rows[0]?.attempts || 0) <= maxAttempts;
}

export async function clearAuthRateLimit(identifier: string, ip: string): Promise<void> {
  await pool.query("DELETE FROM auth_rate_limits WHERE key_hash=$1", [keyFor(identifier, ip)]);
}
