# AfriBridge Commerce

AfriBridge is an AI-assisted cross-border commerce marketplace connecting Nigerian SMEs with diaspora buyers, beginning with Nigeria-to-UK discovery.

## Current status

This is the first implementation milestone: a responsive marketplace landing page with sample product cards, category filtering and text search. Product data is illustrative and in-memory. Authentication, real merchant records, inventory, checkout, payment processing, shipping and AI integrations are not implemented yet. Do not use this milestone to accept orders or payments.

## Stack

- Next.js 15 / React 19 / TypeScript
- Tailwind CSS 3
- Lucide icons

## Run locally

Requirements: Node.js 20 or newer.

1. Clone the repository.
2. Run npm install.
3. Copy .env.example to .env.local if you need local environment overrides.
4. Run npm run dev.
5. Open http://localhost:3000.

Run npm run typecheck and npm run build before submitting changes.

## Product and engineering notes

See docs/IMPLEMENTATION-PLAN.md for the delivery sequence and docs/PRODUCT-BOUNDARIES.md for launch safeguards. Never commit credentials. Real payments and cross-border fulfilment must remain disabled until provider eligibility, legal responsibilities, settlement, returns and operational controls have been approved.
