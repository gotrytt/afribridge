# AfriBridge Commerce environment variables

## Required

| Variable | Purpose | Exposure |
|---|---|---|
| `DATABASE_URL` | Neon PostgreSQL pooled connection string | Server-only secret |
| `NEXTAUTH_URL` | Canonical application origin | Server config |
| `NEXTAUTH_SECRET` | Signs/encrypts Auth.js JWT sessions | Server-only secret |
| `NEXT_PUBLIC_APP_URL` | Public application origin | Public |

Generate a strong secret locally:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Authentication architecture

AfriBridge now uses **NextAuth.js v4 (Auth.js)**, not Better Auth. It provides:
- Email/password registration through AfriBridge's own registration endpoint.
- Password verification using bcrypt hashes stored in `user_password_credentials`.
- Google OAuth through the Auth.js Google provider.
- Encrypted JWT sessions in secure, HTTP-only cookies.
- Database-backed rate limiting for registration and password sign-in.

The existing quoted `"user"` table remains the canonical marketplace user table. All existing `user_roles`, merchant memberships, enquiries, quotations, orders and audit records continue to reference the same user IDs. The new authentication runtime does not use Better Auth's `account`, `session` or `verification` tables; those legacy tables are intentionally left untouched for now.

### Apply the authentication migration

Run the migration against the exact Neon database configured in Vercel Production. From the repository root in PowerShell:

```powershell
$env:DATABASE_URL = "PASTE_THE_NEON_POSTGRES_CONNECTION_STRING_LOCALLY"
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0000_auth.sql
```

Do not paste the connection string into chat or commit it to Git. The migration is safe to run against an existing Better Auth `"user"` table: it preserves user rows and creates the AfriBridge password, OAuth identity and rate-limit tables.

For a brand-new database, run the remaining migrations in order after `0000_auth.sql`:

```powershell
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0001_marketplace.sql
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0002_global_product_slugs.sql
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0003_payment_webhook_events.sql
```

If the marketplace migrations have already been applied, do not rerun them just because authentication is changing. Only apply `0000_auth.sql`.

### Existing user accounts

Existing user rows and marketplace relationships are preserved. Better Auth password hashes are not copied into the new bcrypt credential table because the old and new password-hashing formats are different. Existing users who have no row in `user_password_credentials` cannot use the new password sign-in until a secure password-reset/migration process is provided. Do not delete old auth tables or user rows during this transition.

Google may create a new user from a Google account only when Google confirms the email address. Linking Google to an existing AfriBridge account is allowed only when that existing account is already marked email-verified. This deliberately prevents an unverified email registration from being claimed through automatic account linking.

Email/password registration currently allows sign-in without email verification, matching the previous product behaviour. Before public production launch, implement and test email verification and password reset/recovery. Do not treat the current authentication release as a complete production identity lifecycle.

## Google sign-in

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a Google Cloud project.
2. Configure the OAuth consent screen. For an app available to all AfriBridge users, select **External** and complete the required app details and verification steps. While the app is in Testing, add permitted Google accounts as test users.
3. Create an OAuth Client ID with application type **Web application**.
4. Add these Authorized JavaScript origins:
   - Local: `http://localhost:3000`
   - Production: `https://afribridge26.vercel.app`
5. Add these Authorized redirect URIs:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://afribridge26.vercel.app/api/auth/callback/google`
6. Add the OAuth credentials to Vercel:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
7. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` in the same environment.
8. Set `NEXTAUTH_URL` to the exact app origin and redeploy.

Google credentials are server-only. Never expose `GOOGLE_CLIENT_SECRET` through a `NEXT_PUBLIC_` variable. The Google button is displayed only when `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`. Set both server credentials before enabling the button.

## Vercel configuration

In Project → Settings → Environment Variables, configure the following for Production:

- `DATABASE_URL`: Neon PostgreSQL pooled connection string.
- `NEXTAUTH_URL=https://afribridge26.vercel.app`.
- `NEXTAUTH_SECRET`: a new random secret generated locally.
- `NEXT_PUBLIC_APP_URL=https://afribridge26.vercel.app`.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: if Google sign-in is enabled.
- `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`: if Google sign-in is enabled.

Set equivalent values for Preview using the appropriate Preview origin and Google redirect URI. After changing environment variables, redeploy. Changing `NEXTAUTH_SECRET` invalidates existing Auth.js sessions, so users will need to sign in again.

## Create the first platform administrator

1. Register the intended administrator account through the normal sign-up page.
2. In the Neon SQL Editor, run the following statement with that exact email address:

```sql
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin' FROM "user" WHERE lower(email) = lower('admin@example.com')
ON CONFLICT DO NOTHING;
```

Replace the example email. Never expose an admin-role assignment endpoint to ordinary users.

## Stripe Checkout — test mode only

Add these two server-only environment variables in Vercel (Production and Preview as appropriate):

| Variable | Value |
|---|---|
| `STRIPE_SECRET_KEY` | Stripe test-mode secret key beginning `sk_test_` |
| `STRIPE_WEBHOOK_SECRET` | Signing secret beginning `whsec_` for the AfriBridge webhook endpoint |

1. Create or sign in to your Stripe account and switch the Stripe Dashboard to **Test mode**.
2. Copy the test secret key from Developers → API keys. Never use a publishable key in `STRIPE_SECRET_KEY`.
3. In Developers → Webhooks, create an endpoint with URL `https://afribridge26.vercel.app/api/payments/stripe/webhook`.
4. Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`.
5. Reveal the endpoint signing secret and save it as `STRIPE_WEBHOOK_SECRET`.
6. Redeploy the Vercel project after saving both variables.

The checkout route creates a server-side Stripe Checkout Session from the saved order total; the browser cannot supply or alter the amount. It reuses an existing open session, creates distinct payment attempts for retries, and records the provider session. The webhook verifies Stripe's signature, checks order, buyer, amount and currency, and uses provider event IDs for idempotency. Only a verified paid event confirms an order. The success redirect is informational and never marks an order paid.

For a test payment, use Stripe's official test card `4242 4242 4242 4242`, any future expiry date and any three-digit CVC when Stripe Checkout offers card entry. Use only test-mode data. Confirm that the webhook changes the order to `confirmed` and the payment to `succeeded`.

**Important:** This repository intentionally rejects live Stripe secret keys. Do not switch to live mode or collect real customer money until Stripe confirms account eligibility, supported business model, settlement arrangements and the marketplace's legal/compliance approvals. Stripe availability and supported payment methods vary by country and account.

## Optional integrations

| Variable | Used for | Exposure |
|---|---|---|
| `OPENAI_API_KEY` | Catalogue-grounded AI Concierge | Server-only |
| `OPENAI_MODEL` | AI model selection | Server config |
| `RESEND_API_KEY` | Transactional email | Server-only |
| `EMAIL_FROM` | Verified sender identity | Server config |
| `CLOUDINARY_CLOUD_NAME` | Product/document media storage | Server config |
| `CLOUDINARY_API_KEY` | Signed media operations | Server-only |
| `CLOUDINARY_API_SECRET` | Signed media operations | Server-only |
| `SENTRY_DSN` | Error monitoring | SDK-dependent |

Never commit `.env.local`, database URLs, Auth.js secrets or provider secrets. Never prefix secrets with `NEXT_PUBLIC_`. Use encrypted Vercel environment variables.
