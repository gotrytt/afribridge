# AfriBridge Commerce environment variables

## Required
| Variable | Purpose | Exposure |
|---|---|---|
| DATABASE_URL | Neon PostgreSQL pooled connection string (use pooled connection on Vercel) | Server-only secret |
| BETTER_AUTH_SECRET | Session encryption secret; generate with `openssl rand -base64 32` | Server-only secret |
| BETTER_AUTH_URL | Canonical app origin | Server config |
| NEXT_PUBLIC_APP_URL | Public application origin | Public |

## Database setup
1. Create a Neon PostgreSQL project and copy its pooled connection string to `DATABASE_URL`.
2. Run `npm install`.
3. Run `npm run db:auth:migrate` to create Better Auth identity/session tables.
4. Run `psql "$DATABASE_URL" -f db/migrations/0001_marketplace.sql`.
5. Run `psql "$DATABASE_URL" -f db/migrations/0002_global_product_slugs.sql`.
6. Run `psql "$DATABASE_URL" -f db/migrations/0003_payment_webhook_events.sql`.
7. Run `npm run dev`.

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
