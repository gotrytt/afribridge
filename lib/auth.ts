import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "afribridge_session";
const SESSION_SECONDS = 60 * 60 * 24 * 30;
type SessionUser = { id: string; name: string | null; email: string };
function secret() {
  const value = process.env.AUTH_SECRET || process.env.BETTER_AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (process.env.NODE_ENV === "production" && !value) throw new Error("AUTH_SECRET must be set in Vercel.");
  return value || "afribridge-local-demo-secret-change-before-production";
}
function signature(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}
export function createSessionToken(user: SessionUser) {
  const payload = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now()/1000)+SESSION_SECONDS })).toString("base64url");
  return payload + "." + signature(payload);
}
export function verifySessionToken(token: string): SessionUser | null {
  try {
    const [payload, supplied] = token.split(".");
    if (!payload || !supplied) return null;
    const expected = signature(payload);
    const a = Buffer.from(supplied), b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a,b)) return null;
    const data = JSON.parse(Buffer.from(payload,"base64url").toString("utf8"));
    if (!data.id || !data.email || !data.exp || data.exp < Math.floor(Date.now()/1000)) return null;
    return { id: String(data.id), name: data.name ? String(data.name) : null, email: String(data.email) };
  } catch { return null; }
}
export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  return token ? verifySessionToken(token) : null;
}
export async function setSessionCookie(response: import("next/server").NextResponse, user: SessionUser) {
  response.cookies.set(COOKIE_NAME, createSessionToken(user), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: SESSION_SECONDS,
  });
}
export const auth = {
  api: {
    async getSession(_context?: { headers?: Headers }) {
      const user = await getCurrentUser();
      return user ? { user } : null;
    },
  },
};
