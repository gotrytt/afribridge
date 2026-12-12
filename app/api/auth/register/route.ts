import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";
const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(72),
});

export async function POST(request: Request) {
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return NextResponse.json({ error: "Enter your name, a valid email and a password of at least 6 characters." }, { status: 400 });
  const name = input.data.name;
  const email = input.data.email.toLowerCase();
  try {
    const passwordHash = await bcrypt.hash(input.data.password, 10);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const inserted = await client.query<{id:string}>(
        `INSERT INTO "user"(id,name,email,"emailVerified","createdAt","updatedAt")
         VALUES($1,$2,$3,false,now(),now()) RETURNING id`,
        [randomUUID(), name, email],
      );
      const userId = inserted.rows[0].id;
      await client.query("INSERT INTO user_password_credentials(user_id,password_hash) VALUES($1,$2)", [userId,passwordHash]);
      await client.query("INSERT INTO user_roles(user_id,role) VALUES($1,'buyer') ON CONFLICT DO NOTHING", [userId]);
      await client.query("COMMIT");
      const response = NextResponse.json({ success: true, redirectTo: "/dashboard" }, { status: 201 });
      await setSessionCookie(response, { id:userId, name, email });
      return response;
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as {code?:string}).code === "23505") return NextResponse.json({ error: "An account with this email already exists. Please sign in." }, { status: 409 });
      throw error;
    } finally { client.release(); }
  } catch (error) {
    console.error("[AfriBridge] Registration failed:", error);
    return NextResponse.json({ error: "Could not create account. Please check the database connection and try again." }, { status: 500 });
  }
}
