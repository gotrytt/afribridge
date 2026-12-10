# AfriBridge Commerce

AI-assisted cross-border commerce connecting Nigerian SMEs with diaspora buyers, initially Nigeria → UK.

Stack: Next.js App Router · React · TypeScript · Neon PostgreSQL · Better Auth · Vercel.

## Quick start
1. Copy `.env.example` to `.env.local`.
2. Create a Neon project and set `DATABASE_URL` to its pooled connection string.
3. Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`.
4. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` to `http://localhost:3000`.
5. Run `npm install`.
6. Run `npm run db:auth:migrate`.
7. Apply `db/migrations/0001_marketplace.sql` using `psql "$DATABASE_URL" -f db/migrations/0001_marketplace.sql`.
8. Run `npm run dev`.

See [environment setup](docs/ENVIRONMENT.md) and [implementation plan](docs/IMPLEMENTATION-PLAN.md).

The marketplace currently displays only approved merchant listings with published products. Merchant verification, product CRUD, enquiries, quotations, orders, payments and AI are still in the delivery backlog.

## Payment safety
The PRD requires Stripe test mode first. AfriBridge must not hold funds, offer escrow or perform automated seller payouts. Production payments require provider eligibility, settlement arrangements and compliance approval.
