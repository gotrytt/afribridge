# AfriBridge implementation plan

The PRD's MVP is Nigeria-to-UK cross-border commerce, organised around Discover, Transact and Grow. The codebase now includes the main buyer/merchant transaction path; production release still depends on integrations, testing and legal/operational sign-off.

## Implemented in the repository
- [x] Responsive landing page and accessible discovery UI with illustrative fixtures
- [x] Neon PostgreSQL connection layer and marketplace schema
- [x] Auth.js v4 email/password registration and sign-in with bcrypt password hashes and JWT sessions
- [x] Google OAuth sign-in with verified-email checks and safe account-linking rules
- [x] Database-backed authentication rate limiting
- [x] Protected buyer dashboard and sign-out
- [x] Merchant application submission and administrator approve/reject/request-information workflow
- [x] Merchant product creation, catalogue listing and publish/draft/archive controls
- [x] Public catalogue search/category filters and approved merchant product detail pages
- [x] Buyer enquiry creation and merchant quotation response
- [x] Buyer quote review, acceptance and order creation with shipping-address snapshot
- [x] Buyer order tracking and merchant fulfilment status transitions
- [x] Stripe-hosted test Checkout route and signature-verified webhook processing with event idempotency and amount/currency checks
- [x] Catalogue-grounded Concierge search with optional OpenAI Responses API narration
- [x] AfriBridge Commerce brand identity and page metadata
- [x] Role-protected administrator control centre with marketplace KPIs and recent audit activity
- [x] User directory/search and controlled administrator-access grants/revocations
- [x] Product listing moderation and category activation controls
- [x] Read-only order, enquiry and payment oversight for administrators

## Remaining MVP and release work
- [ ] Email verification and secure password reset/recovery
- [ ] Safe migration/recovery path for accounts created under the previous Better Auth password system
- [ ] Secure merchant verification-document intake, private storage and administrator document review
- [ ] Product image upload, image moderation and product edit workflow
- [ ] Stripe Billing subscriptions, cancellation and renewal webhooks
- [ ] Email notifications and transactional templates
- [ ] Merchant-facing analytics and reporting beyond the platform-level administrator overview
- [ ] Shipping integrations, customs/tax information, returns and dispute operations
- [ ] Automated unit/integration/e2e tests, load testing and penetration/security review
- [ ] Monitoring, backup/restore exercises, incident runbooks and controlled pilot

## Guardrails
- Neon PostgreSQL is the system of record; AfriBridge's `"user"` table remains the canonical user identity store.
- Auth.js manages OAuth flows and encrypted JWT sessions; password hashes are stored separately using bcrypt.
- Database and provider credentials remain server-only.
- Protected data access uses explicit server-side tenant and role checks.
- Store money in integer minor units and preserve ISO currency codes.
- Never trust browser-supplied totals or payment-success redirects.
- Verify webhook signatures and persist event IDs for idempotent processing.
- Never store card details. Do not implement escrow, wallets or automated payouts.
- Production payments require provider eligibility, settlement arrangements and legal/compliance approval.
- Preserve reduced-motion support and target WCAG 2.2 AA.

This is an active MVP build, not a production-ready cross-border payment service. The PRD's UX, architecture, payment architecture, security, compliance and release approvals remain subject to formal sign-off. Code paths requiring Neon, Stripe or OpenAI cannot be exercised end-to-end until their environment variables are supplied.
