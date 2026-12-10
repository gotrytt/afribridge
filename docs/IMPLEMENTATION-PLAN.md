# AfriBridge implementation plan

## Initial delivery
The first milestone establishes the Next.js application shell and responsive marketplace discovery experience. Catalogue entries are illustrative UI fixtures only, not live inventory or verified merchant offers.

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
- Enforce authorization at the data-access boundary.
- Preserve reduced-motion support and target WCAG 2.2 AA.

## Milestone status
- [x] Repository initialized
- [x] Responsive marketplace landing and discovery UI
- [x] Search and category filtering for illustrative data
- [x] Reduced-motion stylesheet and visible keyboard focus
- [ ] Persistent database and migrations
- [ ] Authentication and role authorization
- [ ] Merchant onboarding and verification
- [ ] Real catalogue and product media
- [ ] Quote, order and payment workflows
- [ ] AI search integration
- [ ] CI, automated tests and deployment

## Local development
Requires Node.js 20+. Run npm install, npm run dev, then open http://localhost:3000.
