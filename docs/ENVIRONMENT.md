# AfriBridge Commerce environment variables

## Required
| Variable | Purpose | Exposure |
|---|---|---|
| DATABASE_URL | Neon PostgreSQL pooled connection string (use pooled connection on Vercel) | Server-only secret |
| BETTER_AUTH_SECRET | Session encryption secret; generate with `openssl rand -base64 32` | Server-only secret |
| BETTER_AUTH_URL | Canonical app origin | Server config |
| NEXT_PUBLIC_APP_URL | Public application origin | Public |

## Better Auth database verification

AfriBridge uses **Better Auth with the PostgreSQL database configured by `DATABASE_URL`**. Neon Auth's Auth URL and JWKS URL are not used by this implementation. Do not put either URL in `DATABASE_URL`.

The four Better Auth tables must exist in the same PostgreSQL database and schema that the production `DATABASE_URL` points to. Creating similarly named tables in another Neon project or schema does not make them available to this app.

From the project directory, set `DATABASE_URL` to the exact Neon PostgreSQL connection string used by the Vercel Production environment, then run:

```powershell
npm install
npm run db:auth:check
```

The check reports missing tables or columns expected by the installed Better Auth configuration. If it reports schema differences, apply the migration to that same database:

```powershell
npm run db:auth:migrate
npm run db:auth:check
```

Do not run migrations against a different Neon branch, database, or schema. Do not disable Better Auth schema validation to work around a mismatch. After changing database schema, retry sign-up.

The auth API now logs the underlying Better Auth exception to Vercel Runtime Logs under the prefix `[AfriBridge Better Auth]`. This helps distinguish a schema mismatch from a database connection, permissions, or provider configuration error. Never share database URLs, passwords, OAuth secrets, or session tokens in logs.

## Google sign-in
Google sign-in uses the existing Better Auth identity and session system. Email/password authentication remains available.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a Google Cloud project.
2. Configure the OAuth consent screen. For an app available to all AfriBridge users, select **External** and complete the required app details and verification steps. While the app is in Testing, add the Google accounts permitted to test it as test users.
3. Create an OAuth Client ID with application type **Web application**.
4. Add these Authorized JavaScript origins:
   - Local: `http://localhost:3000`
   - Production: `https://afribridge26.vercel.app`
5. Add these Authorized redirect URIs:
   - Local: `http://localhost:3000/api/auth/callback/google`
   - Production: `https://afribridge26.vercel.app/api/auth/callback/google`
6. Copy the OAuth Client ID and Client Secret into the matching Vercel environment variables. Do not expose the client secret with a `NEXT_PUBLIC_` prefix.
7. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` in the same Vercel environments, and redeploy.
8. For local development, place the credentials in the ignored `.env.local` file and set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

Google environment variables:
| Variable | Purpose | Exposure |
|---|---|---|
| `GOOGLE_CLIENT_ID` | Google OAuth web client ID | Server config |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Server-only secret |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | Controls whether the Google sign-in button is displayed | Public feature flag |

Better Auth constructs the callback URL from `BETTER_AUTH_URL`. Ensure that it exactly matches the domain used in the corresponding Google redirect URI. Google sign-in creates a normal AfriBridge account/session and returns the user to `/dashboard`. Existing email/password sign-in is unchanged.

## Database setup
1. Create a Neon PostgreSQL project and copy its pooled connection string to `DATABASE_URL`.
2. Run `npm install`.
3. Run `npm run db:auth:migrate` to create/update Better Auth identity/session tables.
4. Run `npm run db:auth:check` to verify the Better Auth schema.
5. Run `psql "$DATABASE_URL" -f db/migrations/0001_marketplace.sql`.
6. Run `psql "$DATABASE_URL" -f db/migrations/0002_global_product_slugs.sql`.
7. Run `psql "$DATABASE_URL" -f db/migrations/0003_payment_webhook_events.sql`.
8. Run `npm run dev`.

## Create the first platform administrator
1. Register the intended administrator account through the normal sign-up page.
2. In the Neon SQL Editor, run the following statement with that exact email address:

```sql
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin' FROM "user" WHERE lower(email) = lower('admin@example.com')
ON CONFLICT DO NOTHING;
```

Replace the example email. Never expose an admin-role assignment endpoint to ordinary users.

## Vercel
Add the required variables in Project → Settings → Environment Variables. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `https://afribridge26.vercel.app` for Production. Add the Preview URL to Preview separately. Use Neon's pooled connection string.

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
| OPENAI_API_KEY | Catalogue-grounded AI Concierge | Server-only |
| OPENAI_MODEL | AI model selection | Server config |
| RESEND_API_KEY | Transactional email | Server-only |
| EMAIL_FROM | Verified sender identity | Server config |
| CLOUDINARY_CLOUD_NAME | Product/document media storage | Server config |
| CLOUDINARY_API_KEY | Signed media operations | Server-only |
| CLOUDINARY_API_SECRET | Signed media operations | Server-only |
| SENTRY_DSN | Error monitoring | SDK-dependent |

Never commit `.env.local`, database URLs, Better Auth secrets or provider secrets. Never prefix secrets with `NEXT_PUBLIC_`. Use encrypted Vercel environment variables.
