import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { checkAuthRateLimit } from "@/lib/auth-rate-limit";

export const runtime = "nodejs";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
});

export async function POST(request: Request) {
  const expectedOrigin = new URL(
    process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || request.url,
  ).origin;
  const origin = request.headers.get("origin");
  if (origin && origin !== expectedOrigin) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }

  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success || (input.success && Buffer.byteLength(input.data.password, "utf8") > 72)) {
    return NextResponse.json(
      { error: "Enter a valid name and email. Passwords must be 8–72 characters (maximum 72 UTF-8 bytes)." },
      { status: 400 },
    );
  }

  const name = input.data.name;
  const email = input.data.email.toLowerCase();
  const password = input.data.password;
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";

  try {
    if (!(await checkAuthRateLimit(`register:${email}`, ip, 5))) {
      return NextResponse.json({ error: "Too many registration attempts. Please try again in 15 minutes." }, { status: 429 });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const user = await client.query<{ id: string }>(
        `INSERT INTO "user"(id,name,email,"emailVerified","createdAt","updatedAt")
         VALUES($1,$2,$3,false,now(),now())
         RETURNING id`,
        [randomUUID(), name, email],
      );
      await client.query(
        "INSERT INTO user_password_credentials(user_id,password_hash) VALUES($1,$2)",
        [user.rows[0].id, passwordHash],
      );
      await client.query("COMMIT");
      return NextResponse.json({ success: true }, { status: 201 });
    } catch (error) {
      await client.query("ROLLBACK");
      const code = (error as { code?: string })?.code;
      if (code === "23505") {
        return NextResponse.json({ error: "An account with this email already exists. Please sign in instead." }, { status: 409 });
      }
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    const authError = error as {
      name?: string;
      message?: string;
      stack?: string;
      code?: string;
      constraint?: string;
    };
    console.error("[AfriBridge Auth] Registration failed", {
      name: authError?.name || "UnknownError",
      message: authError?.message || "Unknown error",
      stack: authError?.stack,
      databaseCode: authError?.code,
      constraint: authError?.constraint,
    });
    return NextResponse.json({ error: "Account creation is temporarily unavailable. Please try again." }, { status: 500 });
  }
}
