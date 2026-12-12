import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { pool } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
export const runtime = "nodejs";
const schema = z.object({ email:z.string().trim().email().max(254), password:z.string().min(1).max(72) });
export async function POST(request:Request) {
  const input=schema.safeParse(await request.json().catch(()=>null));
  if(!input.success) return NextResponse.json({error:"Enter your email and password."},{status:400});
  try {
    const result=await pool.query<{id:string;name:string|null;email:string;password_hash:string}>(
      `SELECT u.id,u.name,u.email,p.password_hash FROM "user" u
       JOIN user_password_credentials p ON p.user_id=u.id WHERE lower(u.email)=lower($1) LIMIT 1`,
      [input.data.email],
    );
    const user=result.rows[0];
    if(!user || !(await bcrypt.compare(input.data.password,user.password_hash)))
      return NextResponse.json({error:"Email or password is incorrect."},{status:401});
    const response=NextResponse.json({success:true,redirectTo:"/dashboard"});
    await setSessionCookie(response,{id:user.id,name:user.name,email:user.email});
    return response;
  } catch(error) {
    console.error("[AfriBridge] Login failed:",error);
    return NextResponse.json({error:"Could not sign in. Please try again."},{status:500});
  }
}
