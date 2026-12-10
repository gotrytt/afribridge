# AfriBridge Commerce

AfriBridge is an AI-assisted cross-border commerce marketplace connecting Nigerian SMEs with diaspora buyers, beginning with Nigeria-to-UK discovery.

## Current implementation

- Responsive marketplace landing and discovery UI with illustrative catalogue fixtures.
- Supabase SSR client and session-refresh middleware.
- Email/password sign-up and sign-in.
- Protected buyer dashboard and sign-out.
- Basic merchant application submission to a pending-review organization.
- Initial PostgreSQL schema with Row Level Security for profiles, organizations, products, enquiries, quotations, orders and payment records.
- GitHub Actions type-check and production-build validation.

This is an incremental foundation, not a production-ready commerce service. Product cards remain sample data. Merchant document verification, product management UI, buyer enquiries, quotations, orders, payment checkout/webhooks, AI Concierge, notifications, analytics and shipping workflows are not yet complete. No real orders or payments should be accepted.

## Stack

- Next.js 15 / React 19 / TypeScript
- Tailwind CSS 3 and Lucide icons
- Supabase PostgreSQL, Auth and Storage (Auth and initial database schema wired)

## Local development

Requirements: Node.js 20 or newer.

1. Clone the repository and run `npm install`.
2. Copy `.env.example` to `.env.local` and set the Supabase URL and anon/publishable key.
3. Apply the SQL migration in `supabase/migrations` to your Supabase project.
4. Enable email/password authentication in Supabase and set the local site URL to `http://localhost:3000`.
5. Run `npm run dev` and open `http://localhost:3000`.

Run `npm run typecheck` and `npm run build` before submitting changes.

## Environment variables

See [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md). Never commit secrets. The Supabase service-role key is not needed for the current feature set and must never be exposed to the browser.

## Product and engineering notes

See [docs/IMPLEMENTATION-PLAN.md](docs/IMPLEMENTATION-PLAN.md) and [docs/PRODUCT-BOUNDARIES.md](docs/PRODUCT-BOUNDARIES.md). Production payments remain disabled until provider eligibility, settlement arrangements, legal responsibilities and compliance review have been approved.
