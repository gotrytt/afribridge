# AfriBridge Commerce Commerce

AI-assisted cross-border commerce connecting Nigerian SMEs with diaspora buyers, initially Nigeria → UK.

Stack: Next.js App Router · React · TypeScript · Neon PostgreSQL · Better Auth · Vercel.

## Quick start
1. Copy `.env.example` to `.env.local`.
2. Create a Neon project and set `DATABASE_URL` to its pooled connection string.
3. Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`.
4. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `http://localhost:3000`.
5. Run `npm install`.
6. Run `npm run db:auth:migrate`.
7. Apply `db/migrations/0001_marketplace.sql`.
8. Apply `db/migrations/0002_global_product_slugs.sql`.
9. Apply `db/migrations/0003_payment_webhook_events.sql`.
10. Run `npm run dev`.

See [environment setup](docs/ENVIRONMENT.md) and [implementation plan](docs/IMPLEMENTATION-PLAN.md).

Implemented application flows include buyer/merchant authentication, merchant application review, product catalogue management, public product discovery, buyer enquiries, merchant quotations, order creation and tracking, Stripe test Checkout/webhook processing, and a catalogue-grounded AI Concierge. Secure merchant media/document workflows, Stripe Billing, email notifications, analytics and full production readiness remain open work.

## Payment safety
The PRD requires Stripe test mode first. AfriBridge Commerce must not hold funds, offer escrow or perform automated seller payouts. Production payments require provider eligibility, settlement arrangements and compliance approval.
