import "server-only";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth/next";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { pool } from "@/lib/db";
import { checkAuthRateLimit, clearAuthRateLimit } from "@/lib/auth-rate-limit";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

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

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: "/sign-in" },
  // Keep detailed diagnostics in Vercel Runtime Logs, never in browser responses.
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
      if (process.env.NODE_ENV !== "production") {
        console.debug("[NextAuth][debug]", { code });
      }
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
        if (!email || !password || email.length > 254 || password.length > 128) return null;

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
    ...(googleClientId && googleClientSecret
      ? [
          GoogleProvider({
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            authorization: { params: { prompt: "select_account" } },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;

      const google = (profile || {}) as {
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      };
      const email = String(google.email || "").trim().toLowerCase();
      if (!account.providerAccountId || !email || google.email_verified !== true) return false;

      const client = await pool.connect();
      let committed = false;
      try {
        await client.query("BEGIN");
        const linked = await client.query<{ user_id: string }>(
          "SELECT user_id FROM auth_oauth_accounts WHERE provider='google' AND provider_account_id=$1 FOR UPDATE",
          [account.providerAccountId],
        );

        let userId = linked.rows[0]?.user_id;
        if (userId) {
          const userExists = await client.query('SELECT id FROM "user" WHERE id=$1', [userId]);
          if (!userExists.rowCount) {
            await client.query("ROLLBACK");
            return false;
          }
        } else {
          const existing = await client.query<{ id: string; email_verified: boolean }>(
            'SELECT id,"emailVerified" AS email_verified FROM "user" WHERE lower(email)=lower($1) FOR UPDATE',
            [email],
          );
          if (existing.rows[0]) {
            // Do not attach Google to an unverified password account: a third
            // party could otherwise pre-register someone else's email address.
            if (!existing.rows[0].email_verified) {
              await client.query("ROLLBACK");
              return false;
            }
            userId = existing.rows[0].id;
            await client.query(
              'UPDATE "user" SET name=COALESCE(NULLIF(name,\'\'),$1),image=COALESCE(image,$2),"updatedAt"=now() WHERE id=$3',
              [google.name || email, google.picture || null, userId],
            );
          } else {
            userId = randomUUID();
            await client.query(
              'INSERT INTO "user"(id,name,email,"emailVerified",image,"createdAt","updatedAt") VALUES($1,$2,$3,true,$4,now(),now())',
              [userId, google.name || email, email, google.picture || null],
            );
          }

          const existingGoogleForUser = await client.query<{ provider_account_id: string }>(
            "SELECT provider_account_id FROM auth_oauth_accounts WHERE provider='google' AND user_id=$1",
            [userId],
          );
          if (existingGoogleForUser.rows[0] && existingGoogleForUser.rows[0].provider_account_id !== account.providerAccountId) {
            await client.query("ROLLBACK");
            return false;
          }

          const inserted = await client.query<{ user_id: string }>(
            "INSERT INTO auth_oauth_accounts(provider,provider_account_id,user_id,email) VALUES('google',$1,$2,$3) ON CONFLICT DO NOTHING RETURNING user_id",
            [account.providerAccountId, userId, email],
          );
          if (!inserted.rowCount) {
            const owner = await client.query<{ user_id: string }>(
              "SELECT user_id FROM auth_oauth_accounts WHERE provider='google' AND provider_account_id=$1",
              [account.providerAccountId],
            );
            if (owner.rows[0]?.user_id !== userId) {
              await client.query("ROLLBACK");
              return false;
            }
          }
        }

        await client.query("COMMIT");
        committed = true;
        return true;
      } catch (error) {
        const authError = error as {
          name?: string;
          message?: string;
          stack?: string;
          code?: string;
          constraint?: string;
        };
        console.error("[AfriBridge Auth] Google account linking failed", {
          name: authError?.name || "UnknownError",
          message: authError?.message || "Unknown error",
          stack: authError?.stack,
          databaseCode: authError?.code,
          constraint: authError?.constraint,
        });
        return false;
      } finally {
        if (!committed) await client.query("ROLLBACK").catch(() => undefined);
        client.release();
      }
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google" && account.providerAccountId) {
        const result = await pool.query<{ user_id: string }>(
          "SELECT user_id FROM auth_oauth_accounts WHERE provider='google' AND provider_account_id=$1",
          [account.providerAccountId],
        );
        if (!result.rows[0]) throw new Error("Google identity is not linked to an AfriBridge user.");
        token.sub = result.rows[0].user_id;
      } else if (user?.id) {
        token.sub = user.id;
      }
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
