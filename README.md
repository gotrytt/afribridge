# AfriBridge Commerce

AI-assisted cross-border commerce connecting Nigerian SMEs with diaspora buyers, initially Nigeria → UK.

Stack: Next.js App Router · React · TypeScript · Neon PostgreSQL · NextAuth.js v4 · Vercel.

## Quick start

1. Copy `.env.example` to `.env.local`.
2. Create a Neon project and set `DATABASE_URL` to its pooled PostgreSQL connection string.
3. Set `NEXTAUTH_URL=http://localhost:3000` and generate `NEXTAUTH_SECRET` with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.
4. Run `npm install`.
5. Apply `db/migrations/0000_auth.sql` to the Neon database.
6. Apply `db/migrations/0001_marketplace.sql`, `0002_global_product_slugs.sql` and `0003_payment_webhook_events.sql` in order if setting up a new database.
7. Add Google OAuth credentials to `.env.local` if Google sign-in is required, and set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
8. Run `npm run dev`.

See [environment setup](docs/ENVIRONMENT.md) and [implementation plan](docs/IMPLEMENTATION-PLAN.md).

Implemented application flows include email/password registration and sign-in, Google OAuth, buyer/merchant dashboards, merchant application review, product catalogue management, public product discovery, buyer enquiries, merchant quotations, order creation and tracking, Stripe test Checkout/webhook processing, and a catalogue-grounded AI Concierge. Email verification, password recovery, secure merchant media/document workflows, Stripe Billing, email notifications, analytics and full production readiness remain open work.

## Payment safety

The PRD requires Stripe test mode first. AfriBridge Commerce must not hold funds, offer escrow or perform automated seller payouts. Production payments require provider eligibility, settlement arrangements and compliance approval.
