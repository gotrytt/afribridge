import "server-only";
import { betterAuth } from "better-auth";
import { pool } from "@/lib/db";

const appUrl = process.env.BETTER_AUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const secret = process.env.BETTER_AUTH_SECRET;
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (process.env.NODE_ENV === "production" && !secret) {
  throw new Error("BETTER_AUTH_SECRET must be configured for production.");
}

if (process.env.NODE_ENV === "production" && Boolean(googleClientId) !== Boolean(googleClientSecret)) {
  throw new Error("Both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together.");
}

export const auth = betterAuth({
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      allowDifferentEmails: false,
    },
  },
  database: pool,
  baseURL: appUrl,
  secret: secret || "development-only-secret-change-before-deploy-00000000",
  trustedOrigins: [appUrl],
  emailAndPassword: { enabled: true, requireEmailVerification: false },
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            prompt: "select_account" as const,
          },
        },
      }
    : {}),
  advanced: { useSecureCookies: process.env.NODE_ENV === "production" },
});
