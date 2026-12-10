# AfriBridge environment variables

## Required for authentication and database-backed routes

| Variable | Where to get it | Exposure |
|---|---|---|
| NEXT_PUBLIC_APP_URL | Your local/deployed app URL | Public |
| NEXT_PUBLIC_SUPABASE_URL | Supabase project settings → API | Public |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Supabase project settings → API (publishable/anon key) | Public; protected by Row Level Security |

Apply `supabase/migrations/202612100001_initial_marketplace.sql` to the Supabase project. Enable email/password authentication and configure the allowed redirect URLs for local and deployed environments.

## Optional, add only when implementing the related feature

| Variable | Used for | Exposure |
|---|---|---|
| OPENAI_API_KEY | Grounded AI Concierge responses | Server-only secret |
| OPENAI_MODEL | Model selection for AI Concierge | Server config |
| STRIPE_SECRET_KEY | Server-side Checkout and Billing API | Server-only secret |
| STRIPE_WEBHOOK_SECRET | Verifying Stripe webhook signatures | Server-only secret |
| NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY | Stripe client-side elements if needed | Public |
| RESEND_API_KEY | Transactional email | Server-only secret |
| EMAIL_FROM | Verified sender identity | Server config |
| SENTRY_DSN | Error monitoring | Public DSN or server config depending SDK setup |
| SUPABASE_SERVICE_ROLE_KEY | Privileged server-only admin tasks, only when unavoidable | Highly privileged server-only secret |

## Secrets policy

Never commit `.env.local`, production secrets, payment keys, webhook secrets or the Supabase service-role key. Never prefix secret values with `NEXT_PUBLIC_`. Do not paste credentials into GitHub issues or chat. Use local `.env.local` for development and your hosting provider's encrypted environment-variable settings for deployment.

## Payment safety

The PRD requires Stripe test mode first. Production payment variables must not be enabled until provider eligibility, settlement structure, contracting, cross-border requirements and compliance review are approved. The current code does not create Checkout sessions or accept payments.
