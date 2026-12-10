# AfriBridge environment variables

Required variables:
- `DATABASE_URL`: Neon PostgreSQL pooled connection string; server-only.
- `BETTER_AUTH_SECRET`: generate with `openssl rand -base64 32`; server-only.
- `BETTER_AUTH_URL`: canonical app origin.
- `NEXT_PUBLIC_APP_URL`: public application origin.

Database setup: create a Neon project, configure `DATABASE_URL`, run `npm install`, run `npm run db:auth:migrate`, then apply `db/migrations/0001_marketplace.sql` with `psql "$DATABASE_URL" -f db/migrations/0001_marketplace.sql`. Better Auth's migration must run first because marketplace records reference its quoted PostgreSQL `"user"` table.

Vercel: set all four required variables in Project → Settings → Environment Variables. Set the two app URL variables to the Vercel deployment origin for each environment. Use Neon's pooled connection string.

Email confirmation is disabled for email/password registration, as requested. Password reset and transactional notifications need an email provider before activation.

Optional future integrations: `OPENAI_API_KEY`, `OPENAI_MODEL`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `SENTRY_DSN`. Secret values must remain server-side; never prefix secrets with `NEXT_PUBLIC_` or commit `.env.local`.
