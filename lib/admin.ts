import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";

export async function requireAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const result = await pool.query(
    "SELECT 1 FROM user_roles WHERE user_id = $1 AND role = 'admin' LIMIT 1",
    [session.user.id]
  );
  if (!result.rowCount) redirect("/dashboard");
  return session;
}
