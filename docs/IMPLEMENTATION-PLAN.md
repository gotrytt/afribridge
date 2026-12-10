# AfriBridge implementation plan

The PRD's MVP is Nigeria-to-UK cross-border commerce, organised around Discover, Transact and Grow. P0 scope includes buyer authentication; merchant onboarding and verification; catalogue, storefronts and search; AI Concierge; enquiries, quotations and orders; Stripe test Checkout/Billing and webhooks; subscriptions; notifications; administrator operations; and basic analytics.

## Delivery sequence
1. Platform foundation: Next.js, accessibility, Neon PostgreSQL, Better Auth and CI.
2. Identity and roles: buyer, merchant and platform-admin authorization.
3. Merchant onboarding: profiles, private verification documents and administrator review.
4. Marketplace: merchant product CRUD, media, public storefronts and search.
5. Buyer commerce: enquiries, quotations, acceptance, order snapshots and tracking.
6. Payments: provider abstraction, Stripe test Checkout/Billing, verified idempotent webhooks and reconciliation.
7. AI Concierge: retrieval-grounded catalogue discovery with no invented commercial facts.
8. Notifications, analytics, monitoring, backup/restore, runbooks and controlled pilot.

## Guardrails
- Neon PostgreSQL is the system of record; Better Auth owns identity and sessions.
- Database and provider credentials remain server-only.
- Protected data access uses explicit server-side tenant and role checks.
- Store money in integer minor units and preserve ISO currency codes.
- Never trust browser-supplied totals or payment-success redirects.
- Verify webhook signatures and make event handling idempotent.
- Never store card details. Do not implement escrow, wallets or automated payouts.
- Production payments require provider eligibility, settlement arrangements and legal/compliance approval.
- Preserve reduced-motion support and target WCAG 2.2 AA.

## Milestone status
- [x] Responsive landing and discovery UI with illustrative fixtures
- [x] Neon PostgreSQL connection layer and core marketplace schema
- [x] Better Auth email/password sign-up and sign-in (email confirmation disabled)
- [x] Protected buyer dashboard and sign-out
- [x] Transactional merchant application submission
- [x] Public marketplace query and product-detail routes backed by approved/published records
- [x] Admin merchant application approval/rejection workflow and audit entries\n- [ ] Secure merchant document upload and document review
- [x] Merchant product creation, catalogue listing and visibility controls\n- [ ] Secure product media upload
- [x] Buyer enquiries and merchant quotation workflow
- [x] Quote acceptance and order creation with shipping-address snapshot
- [x] Stripe test Checkout, payment-signature verification and idempotent payment confirmation webhook\n- [ ] Stripe Billing/subscription checkout and renewal webhooks
- [ ] Grounded AI Concierge
- [ ] Email notifications and analytics
- [ ] Security review, operational runbooks and controlled pilot

This is an active MVP build, not a production-ready cross-border payment service. PRD sign-offs for architecture, payments, security, compliance and release remain subject to approval.
