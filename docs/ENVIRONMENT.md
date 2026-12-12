# AfriBridge Commerce environment variables

## Required

| Variable | Purpose | Exposure |
|---|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string | Server-only secret |
| `AUTH_SECRET` or `BETTER_AUTH_SECRET` | Signs AfriBridge session cookies | Server-only secret |
| `NEXT_PUBLIC_APP_URL` | Public application origin | Public |

Generate a strong session secret locally:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

## Authentication architecture

AfriBridge uses its own credentials-based authentication with bcrypt password hashes and signed, HTTP-only session cookies. It does not use NextAuth.js or Better Auth at runtime. Do not configure `NEXTAUTH_URL` or `NEXTAUTH_SECRET` for this implementation.

The Neon-managed `neon_auth` schema is treated as a source of existing profile records only. The application uses `public."user"` as its canonical user table. The import migration preserves each user's ID, name, email, profile image and timestamps, and maps recognizable legacy roles into `public.user_roles`. It does not modify or delete anything in `neon_auth`.

### Apply database migrations

Run these commands against the exact Neon database configured in Vercel Production. From the repository root in PowerShell:

```powershell
$env:DATABASE_URL = "PASTE_THE_NEON_POSTGRES_CONNECTION_STRING_LOCALLY"
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0000_auth.sql
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0001_marketplace.sql
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0002_global_product_slugs.sql
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0003_payment_webhook_events.sql
psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/0004_import_neon_auth_users.sql
```

If earlier marketplace migrations have already been applied successfully, do not rerun them unnecessarily. Apply only migrations that have not yet been applied, in sequence. The new `0004` migration is designed to be re-runnable: it inserts missing user IDs and roles without overwriting existing public user profiles or deleting records.

Never paste the database connection string into chat or commit it to Git.

### Existing users and password setup

The import preserves existing user accounts and marketplace references by retaining their original IDs. Existing password hashes are deliberately not copied: the previous Neon Auth password format is not assumed to be compatible with AfriBridge's bcrypt credential verification.

Imported users therefore have no AfriBridge password credential until they complete a password setup/reset flow. The current prototype does not provide secure email-based password recovery or email verification. Do not allow users to claim an existing email address by simply submitting a new password; a secure setup flow must verify control of that email address first. For a controlled demo, password credentials can be provisioned by a trusted administrator through a secure, private process.

### Create the first platform administrator

After the migrations, assign the admin role only to a known, trusted account:

```sql
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM public."user"
WHERE lower(email) = lower('admin@example.com')
ON CONFLICT DO NOTHING;
```

Replace the example email with the exact trusted administrator email. Never expose an admin-role assignment endpoint to ordinary users.

## Vercel configuration

In Project → Settings → Environment Variables, configure:

- `DATABASE_URL`: the Neon PostgreSQL connection string.
- `AUTH_SECRET`: a newly generated random secret.
- `NEXT_PUBLIC_APP_URL=https://afribridge26.vercel.app`.

After changing environment variables, redeploy. Keep database URLs and session secrets server-only; never prefix them with `NEXT_PUBLIC_`.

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
