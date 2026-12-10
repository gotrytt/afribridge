# AfriBridge implementation plan

## Delivery sequence
1. Foundation: app structure, design system, accessibility, environment configuration and CI.
2. Identity and roles: buyer, merchant and platform administrator authentication and authorization.
3. Merchant onboarding: business profile, verification, catalogue management and media.
4. Marketplace: searchable product catalogue backed by persisted listings.
5. Buyer journeys: product detail, basket, quote requests, checkout preparation and order tracking.
6. Commerce operations: payment-provider abstraction, verified webhook processing, refunds, reconciliation and auditable order state transitions.
7. AI discovery: grounded product search that cannot invent prices, stock or merchant facts.
8. Production readiness: security and legal review, monitoring, backups, restore tests, runbooks and controlled pilot.

## Architectural guardrails
- Server-side services are authoritative for prices, stock, permissions, order state and payment status.
- Never trust browser-supplied totals or payment-success redirects.
- Verify webhook signatures and make event handling idempotent.
- Do not store card details.
- Do not implement escrow, wallets or automated merchant payouts until legal, provider and operational models are approved.
- Keep secrets out of source control; environment examples contain names and safe placeholders only.
- Enforce authorization at the data-access boundary using Supabase Row Level Security.
- Preserve reduced-motion support and target WCAG 2.2 AA.

## Milestone status
- [x] Repository initialized and CI workflow configured
- [x] Responsive marketplace landing and discovery UI
- [x] Search and category filtering for illustrative data
- [x] Reduced-motion stylesheet and visible keyboard focus
- [x] Supabase SSR client and session refresh middleware
- [x] Email/password sign-up and sign-in actions
- [x] Protected buyer dashboard and sign-out
- [x] Basic merchant application submission (pending review)
- [x] Initial PostgreSQL schema and RLS policies
- [ ] Admin merchant verification and document review
- [ ] Merchant product management and media upload
- [ ] Persisted public catalogue and product detail pages
- [ ] Buyer enquiries and merchant quotations
- [ ] Quote acceptance and order creation
- [ ] Stripe test Checkout, Billing and verified webhooks
- [ ] Grounded AI Concierge
- [ ] Email notifications, analytics and shipping workflows
- [ ] Security review, operational runbooks and controlled pilot

## Local development
Requires Node.js 20+. Run `npm install`, configure `.env.local` using [ENVIRONMENT.md](ENVIRONMENT.md), apply the SQL migration, then run `npm run dev` and open http://localhost:3000.

## Important status note
The catalogue currently uses illustrative in-memory fixtures. No production orders or payments are enabled. The PRD explicitly conditions production payment options on confirmed provider eligibility, settlement arrangements and applicable regulatory requirements.
