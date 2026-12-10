import "server-only";
import { betterAuth } from "better-auth";
import { pool } from "@/lib/db";
const appUrl = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
export const auth = betterAuth({
  database: pool,
  baseURL: appUrl,
  secret: process.env.BETTER_AUTH_SECRET || "development-only-secret-change-before-deploy-00000000",
  trustedOrigins: [appUrl],
  emailAndPassword: { enabled: true, requireEmailVerification: false },
  advanced: { useSecureCookies: process.env.NODE_ENV === "production" },
});
