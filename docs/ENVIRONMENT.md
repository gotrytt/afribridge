# AfriBridge environment variables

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
4. Run `psql "$DATABASE_URL" -f db/migrations/0001_marketplace.sql` to create AfriBridge marketplace tables.
5. Run `psql "$DATABASE_URL" -f db/migrations/0003_payment_webhook_events.sql` to add webhook event idempotency tracking.\n6. Run `npm run dev`.

The marketplace migration expects Better Auth's default quoted PostgreSQL `"user"` table. Application database access is server-side; no database credential is sent to the browser.

## Create the first platform administrator
1. Register the intended administrator account through the normal sign-up page.
2. In the Neon SQL Editor, run the following statement with that exact email address:

```sql
INSERT INTO user_roles (user_id, role)
SELECT id, 'admin' FROM "user" WHERE lower(email) = lower('admin@example.com')
ON CONFLICT DO NOTHING;
```

Replace the example email. Never expose an admin-role assignment endpoint to ordinary users. The administrator can then open `/admin/merchants`.

## Vercel
Add the required variables in Project → Settings → Environment Variables. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to your Vercel deployment origin for Production. Add the Preview URL to Preview separately. Use Neon's pooled connection string.

## Email confirmation
Email/password sign-up is configured for immediate account activation without email verification. Password reset and transactional notifications require a configured email provider before activation.

## Stripe test Checkout
Set `STRIPE_SECRET_KEY` to a Stripe **test-mode** secret key and `STRIPE_WEBHOOK_SECRET` to the signing secret for the webhook endpoint `/api/payments/stripe/webhook`. For local development, use the Stripe CLI to forward `checkout.session.completed`, `checkout.session.async_payment_failed` and `checkout.session.expired` events to that endpoint. The checkout route creates sessions server-side; the webhook verifies the Stripe signature and checks amount and currency against the saved order before confirming it. Do not use live keys or enable production collection until provider eligibility, settlement and compliance approvals are complete.

## Optional integrations
| Variable | Used for | Exposure |
|---|---|---|
| OPENAI_API_KEY | Catalogue-grounded AI Concierge | Server-only |
| OPENAI_MODEL | AI model selection | Server config |
| STRIPE_SECRET_KEY | Stripe test Checkout and Billing | Server-only |
| STRIPE_WEBHOOK_SECRET | Verify Stripe webhook signatures | Server-only |
| NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY | Stripe client SDK | Public |
| RESEND_API_KEY | Transactional email | Server-only |
| EMAIL_FROM | Verified sender identity | Server config |
| CLOUDINARY_CLOUD_NAME | Product/document media storage | Server config |
| CLOUDINARY_API_KEY | Signed media operations | Server-only |
| CLOUDINARY_API_SECRET | Signed media operations | Server-only |
| SENTRY_DSN | Error monitoring | SDK-dependent |

Never commit `.env.local`, database URLs, Better Auth secrets or provider secrets. Never prefix secrets with `NEXT_PUBLIC_`. Use encrypted Vercel environment variables.
