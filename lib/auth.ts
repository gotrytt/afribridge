import "server-only";
import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth/next";
import CredentialsProvider from "next-auth/providers/credentials";
import { pool } from "@/lib/db";
import { checkAuthRateLimit, clearAuthRateLimit } from "@/lib/auth-rate-limit";

if (process.env.NODE_ENV === "production" && !process.env.NEXTAUTH_SECRET) {
  throw new Error("NEXTAUTH_SECRET must be configured for production.");
}
if (process.env.NODE_ENV === "production" && !process.env.NEXTAUTH_URL) {
  throw new Error("NEXTAUTH_URL must be configured for production.");
}

const DUMMY_PASSWORD_HASH = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

function clientIp(headers: Record<string, string | string[] | undefined>) {
  const forwarded = headers["x-forwarded-for"];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return value?.split(",")[0]?.trim() || "unknown";
}

/**
 * Demo authentication: local email/password accounts only.
 * Google OAuth and account linking are intentionally disabled.
 */
export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/sign-in" },
  logger: {
    error(code, metadata) {
      const candidate =
        metadata && typeof metadata === "object" && "error" in metadata
          ? (metadata as { error?: unknown }).error
          : metadata;
      const error = candidate instanceof Error ? candidate : undefined;
      console.error("[NextAuth][error]", {
        code,
        errorName: error?.name,
        errorMessage: error?.message,
        errorStack: error?.stack,
      });
    },
    warn(code) {
      console.warn("[NextAuth][warn]", { code });
    },
    debug(code) {
      if (process.env.NODE_ENV !== "production") console.debug("[NextAuth][debug]", { code });
    },
  },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = String(credentials?.email || "").trim().toLowerCase();
        const password = String(credentials?.password || "");
        if (!email || !password || email.length > 254 || password.length > 72) return null;

        const ip = clientIp(request.headers || {});
        if (!(await checkAuthRateLimit(`login:${email}`, ip, 10))) return null;

        const result = await pool.query<{
          id: string;
          name: string;
          email: string;
          password_hash: string | null;
        }>(
          `SELECT u.id,u.name,u.email,p.password_hash
           FROM "user" u
           LEFT JOIN user_password_credentials p ON p.user_id=u.id
           WHERE lower(u.email)=lower($1)
           LIMIT 1`,
          [email],
        );
        const row = result.rows[0];
        const valid = await bcrypt.compare(password, row?.password_hash || DUMMY_PASSWORD_HASH);
        if (!row || !row.password_hash || !valid) return null;

        await clearAuthRateLimit(`login:${email}`, ip);
        return { id: row.id, name: row.name, email: row.email };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
};

export const auth = {
  api: {
    async getSession(_context?: { headers?: Headers }) {
      return getServerSession(authOptions);
    },
  },
};
