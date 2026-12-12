-- Import Neon-managed user profiles into AfriBridge's public application schema.
-- This migration preserves IDs and profile data, and never modifies neon_auth.
-- Run after 0000_auth.sql and 0001_marketplace.sql. Run 0002 and 0003 before or after this import as their objects do not affect user import.

BEGIN;

CREATE TABLE IF NOT EXISTS public."user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  "emailVerified" boolean NOT NULL DEFAULT false,
  image text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

-- Import only when the source schema and table are present.
DO $$
BEGIN
  IF to_regclass('neon_auth."user"') IS NULL THEN
    RAISE EXCEPTION 'Expected source table neon_auth."user" was not found. No user import was performed.';
  END IF;
END $$;

INSERT INTO public."user" (
  id, name, email, "emailVerified", image, "createdAt", "updatedAt"
)
SELECT
  id::text,
  COALESCE(NULLIF(name, ''), NULLIF(email, ''), 'AfriBridge User'),
  email,
  COALESCE("emailVerified", false),
  image,
  COALESCE("createdAt", now()),
  COALESCE("updatedAt", now())
FROM neon_auth."user"
WHERE email IS NOT NULL AND btrim(email) <> ''
ON CONFLICT (id) DO NOTHING;

CREATE UNIQUE INDEX IF NOT EXISTS user_email_lower_unique_idx
  ON public."user" (lower(email));

CREATE TABLE IF NOT EXISTS public.user_password_credentials (
  user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  password_updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.auth_oauth_accounts (
  provider text NOT NULL,
  provider_account_id text NOT NULL,
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, provider_account_id),
  UNIQUE (provider, user_id)
);

CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  key_hash text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);

DO $$
BEGIN
  CREATE TYPE public.app_role AS ENUM ('buyer', 'merchant', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

-- Carry forward the legacy role where it is recognizable; default other users to buyer.
INSERT INTO public.user_roles (user_id, role)
SELECT
  u.id,
  CASE
    WHEN lower(COALESCE(u.role::text, '')) IN ('admin', 'administrator', 'platform_admin') THEN 'admin'::public.app_role
    WHEN lower(COALESCE(u.role::text, '')) IN ('merchant', 'seller') THEN 'merchant'::public.app_role
    ELSE 'buyer'::public.app_role
  END
FROM neon_auth."user" AS legacy
JOIN public."user" AS u ON u.id = legacy.id
ON CONFLICT (user_id, role) DO NOTHING;

COMMIT;
