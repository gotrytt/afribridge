-- AfriBridge Commerce initial schema. Apply with Supabase CLI or SQL editor.
create extension if not exists pgcrypto;
create type public.app_role as enum ('buyer','merchant','admin');
create type public.merchant_status as enum ('draft','pending_review','verified','rejected','suspended');
create type public.product_status as enum ('draft','published','archived');
create type public.inquiry_status as enum ('open','quoted','accepted','declined','closed');
create type public.quote_status as enum ('draft','sent','accepted','rejected','expired','withdrawn');
create type public.order_status as enum ('awaiting_payment','paid','processing','shipped','delivered','cancelled','refunded');
create type public.payment_status as enum ('pending','succeeded','failed','refunded','partially_refunded','disputed');

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null default '',
 phone text,
 country_code text,
 preferred_currency char(3) not null default 'GBP',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.organizations (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 slug text not null unique,
 country_code char(2) not null default 'NG',
 status public.merchant_status not null default 'draft',
 description text,
 logo_url text,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.organization_members (
 organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('owner','manager','catalogue_editor')),
 created_at timestamptz not null default now(),
 primary key (organization_id,user_id)
);
create table public.merchant_profiles (
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 contact_email text,
 business_registration_number text,
 verification_notes text,
 verified_at timestamptz,
 created_at timestamptz not null default now()
);
create table public.categories (
 id uuid primary key default gen_random_uuid(),
 name text not null unique,
 slug text not null unique,
 description text,
 active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.products (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 category_id uuid references public.categories(id),
 name text not null,
 slug text not null,
 description text not null,
 sku text,
 price_amount numeric(14,2),
 currency char(3) not null default 'GBP',
 minimum_order_quantity integer not null default 1 check (minimum_order_quantity > 0),
 stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
 status public.product_status not null default 'draft',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (organization_id,slug)
);
create table public.product_images (
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null references public.products(id) on delete cascade,
 storage_path text not null,
 alt_text text not null default '',
 sort_order integer not null default 0,
 created_at timestamptz not null default now()
);
create table public.inquiries (
 id uuid primary key default gen_random_uuid(),
 buyer_id uuid not null references auth.users(id),
 organization_id uuid not null references public.organizations(id),
 product_id uuid references public.products(id),
 subject text not null,
 message text not null,
 quantity integer check (quantity is null or quantity > 0),
 destination_country char(2) not null default 'GB',
 status public.inquiry_status not null default 'open',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.quotations (
 id uuid primary key default gen_random_uuid(),
 inquiry_id uuid not null references public.inquiries(id) on delete cascade,
 buyer_id uuid not null references auth.users(id),
 organization_id uuid not null references public.organizations(id),
 quote_number text not null unique,
 status public.quote_status not null default 'draft',
 currency char(3) not null,
 subtotal numeric(14,2) not null check (subtotal >= 0),
 shipping_amount numeric(14,2) not null default 0 check (shipping_amount >= 0),
 tax_amount numeric(14,2) not null default 0 check (tax_amount >= 0),
 total_amount numeric(14,2) generated always as (subtotal + shipping_amount + tax_amount) stored,
 valid_until timestamptz,
 terms text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.orders (
 id uuid primary key default gen_random_uuid(),
 order_number text not null unique,
 quotation_id uuid not null unique references public.quotations(id),
 buyer_id uuid not null references auth.users(id),
 organization_id uuid not null references public.organizations(id),
 status public.order_status not null default 'awaiting_payment',
 currency char(3) not null,
 total_amount numeric(14,2) not null check (total_amount >= 0),
 shipping_address jsonb not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.order_items (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null references public.orders(id) on delete cascade,
 product_id uuid references public.products(id),
 product_name text not null,
 quantity integer not null check (quantity > 0),
 unit_price numeric(14,2) not null check (unit_price >= 0),
 currency char(3) not null,
 created_at timestamptz not null default now()
);
create table public.payment_transactions (
 id uuid primary key default gen_random_uuid(),
 order_id uuid references public.orders(id),
 buyer_id uuid not null references auth.users(id),
 provider text not null,
 provider_reference text unique,
 provider_event_id text unique,
 status public.payment_status not null default 'pending',
 amount numeric(14,2) not null check (amount >= 0),
 currency char(3) not null,
 paid_at timestamptz,
 raw_event jsonb,
 created_at timestamptz not null default now()
);
create table public.audit_logs (
 id bigint generated always as identity primary key,
 actor_id uuid references auth.users(id),
 organization_id uuid references public.organizations(id),
 action text not null,
 entity_type text not null,
 entity_id uuid,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);

create index products_public_browse_idx on public.products(status,category_id,created_at desc);
create index products_org_idx on public.products(organization_id,status);
create index inquiries_buyer_idx on public.inquiries(buyer_id,created_at desc);
create index inquiries_org_idx on public.inquiries(organization_id,status,created_at desc);
create index quotations_buyer_idx on public.quotations(buyer_id,status,created_at desc);
create index orders_buyer_idx on public.orders(buyer_id,created_at desc);
create index orders_org_idx on public.orders(organization_id,status,created_at desc);
create index payments_buyer_idx on public.payment_transactions(buyer_id,created_at desc);

create or replace function public.is_org_member(target_org uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.organization_members m where m.organization_id=target_org and m.user_id=auth.uid()) $$;
create or replace function public.is_org_manager(target_org uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists(select 1 from public.organization_members m where m.organization_id=target_org and m.user_id=auth.uid() and m.role in ('owner','manager')) $$;
-- Admin assignment is intentionally a separate, privileged operation. This table is not writable by normal clients.
create table public.user_roles (
 user_id uuid not null references auth.users(id) on delete cascade,
 role public.app_role not null,
 created_at timestamptz not null default now(),
 primary key(user_id,role)
);
create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public
as $ select exists(select 1 from public.user_roles r where r.user_id=auth.uid() and r.role='admin') $;
revoke all on public.user_roles from anon, authenticated;
grant select on public.user_roles to authenticated;

create or replace function public.create_merchant_application(org_name text, org_slug text, org_description text default null)
returns uuid language plpgsql security definer set search_path = public
as $
declare new_org_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if length(trim(org_name)) < 2 or length(trim(org_name)) > 120 then raise exception 'Business name must be between 2 and 120 characters'; end if;
 if org_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*
returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','')); return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.merchant_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.inquiries enable row level security;
alter table public.quotations enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.user_roles enable row level security;

create policy "profiles read self" on public.profiles for select to authenticated using (id=auth.uid());
create policy "profiles update self" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy "org public verified read" on public.organizations for select to anon,authenticated using (status='verified');
create policy "org members read" on public.organizations for select to authenticated using (public.is_org_member(id));
create policy "org owner create" on public.organizations for insert to authenticated with check (created_by=auth.uid());
create policy "org managers update" on public.organizations for update to authenticated using (public.is_org_manager(id)) with check (public.is_org_manager(id));
create policy "members read same org" on public.organization_members for select to authenticated using (user_id=auth.uid() or public.is_org_member(organization_id));
create policy "merchant profile visible verified" on public.merchant_profiles for select to anon,authenticated using (exists(select 1 from public.organizations o where o.id=organization_id and o.status='verified'));
create policy "merchant profile manager read" on public.merchant_profiles for select to authenticated using (public.is_org_member(organization_id));
create policy "merchant profile manager update" on public.merchant_profiles for all to authenticated using (public.is_org_manager(organization_id)) with check (public.is_org_manager(organization_id));
create policy "categories visible" on public.categories for select to anon,authenticated using (active=true);
create policy "published products public" on public.products for select to anon,authenticated using (status='published' and exists(select 1 from public.organizations o where o.id=organization_id and o.status='verified'));
create policy "org members manage products" on public.products for all to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "product images public" on public.product_images for select to anon,authenticated using (exists(select 1 from public.products p join public.organizations o on o.id=p.organization_id where p.id=product_id and p.status='published' and o.status='verified'));
create policy "org members manage product images" on public.product_images for all to authenticated using (exists(select 1 from public.products p where p.id=product_id and public.is_org_member(p.organization_id))) with check (exists(select 1 from public.products p where p.id=product_id and public.is_org_member(p.organization_id)));
create policy "buyer creates inquiry" on public.inquiries for insert to authenticated with check (buyer_id=auth.uid());
create policy "buyer or merchant reads inquiry" on public.inquiries for select to authenticated using (buyer_id=auth.uid() or public.is_org_member(organization_id));
create policy "merchant updates inquiry" on public.inquiries for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "buyer or merchant reads quotes" on public.quotations for select to authenticated using (buyer_id=auth.uid() or public.is_org_member(organization_id));
create policy "merchant creates quotes" on public.quotations for insert to authenticated with check (public.is_org_member(organization_id));
create policy "merchant updates quotes" on public.quotations for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "buyer or merchant reads orders" on public.orders for select to authenticated using (buyer_id=auth.uid() or public.is_org_member(organization_id));
create policy "buyer reads order items" on public.order_items for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and (o.buyer_id=auth.uid() or public.is_org_member(o.organization_id))));
create policy "buyer reads own payments" on public.payment_transactions for select to authenticated using (buyer_id=auth.uid());
create policy "org managers read audit" on public.audit_logs for select to authenticated using (organization_id is not null and public.is_org_manager(organization_id));

insert into public.categories(name,slug) values
('Fashion & Textiles','fashion-textiles'),('Home & Living','home-living'),('Art & Crafts','art-crafts'),('Beauty & Care','beauty-care'),('Food & Pantry','food-pantry'),('Leather Goods','leather-goods')
on conflict(slug) do nothing;
 or length(org_slug) > 80 then raise exception 'Invalid business URL'; end if;
 insert into public.organizations(name,slug,description,created_by,status)
 values(trim(org_name),org_slug,nullif(trim(org_description),''),auth.uid(),'pending_review')
 returning id into new_org_id;
 insert into public.organization_members(organization_id,user_id,role) values(new_org_id,auth.uid(),'owner');
 insert into public.merchant_profiles(organization_id) values(new_org_id);
 return new_org_id;
end;
$;
grant execute on function public.create_merchant_application(text,text,text) to authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$ begin insert into public.profiles(id,full_name) values(new.id,coalesce(new.raw_user_meta_data->>'full_name','')); return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.merchant_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.inquiries enable row level security;
alter table public.quotations enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.user_roles enable row level security;

create policy "profiles read self" on public.profiles for select to authenticated using (id=auth.uid());
create policy "profiles update self" on public.profiles for update to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy "org public verified read" on public.organizations for select to anon,authenticated using (status='verified');
create policy "org members read" on public.organizations for select to authenticated using (public.is_org_member(id));
create policy "org owner create" on public.organizations for insert to authenticated with check (created_by=auth.uid());
create policy "org managers update" on public.organizations for update to authenticated using (public.is_org_manager(id)) with check (public.is_org_manager(id));
create policy "members read same org" on public.organization_members for select to authenticated using (user_id=auth.uid() or public.is_org_member(organization_id));
create policy "merchant profile visible verified" on public.merchant_profiles for select to anon,authenticated using (exists(select 1 from public.organizations o where o.id=organization_id and o.status='verified'));
create policy "merchant profile manager read" on public.merchant_profiles for select to authenticated using (public.is_org_member(organization_id));
create policy "merchant profile manager update" on public.merchant_profiles for all to authenticated using (public.is_org_manager(organization_id)) with check (public.is_org_manager(organization_id));
create policy "categories visible" on public.categories for select to anon,authenticated using (active=true);
create policy "published products public" on public.products for select to anon,authenticated using (status='published' and exists(select 1 from public.organizations o where o.id=organization_id and o.status='verified'));
create policy "org members manage products" on public.products for all to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "product images public" on public.product_images for select to anon,authenticated using (exists(select 1 from public.products p join public.organizations o on o.id=p.organization_id where p.id=product_id and p.status='published' and o.status='verified'));
create policy "org members manage product images" on public.product_images for all to authenticated using (exists(select 1 from public.products p where p.id=product_id and public.is_org_member(p.organization_id))) with check (exists(select 1 from public.products p where p.id=product_id and public.is_org_member(p.organization_id)));
create policy "buyer creates inquiry" on public.inquiries for insert to authenticated with check (buyer_id=auth.uid());
create policy "buyer or merchant reads inquiry" on public.inquiries for select to authenticated using (buyer_id=auth.uid() or public.is_org_member(organization_id));
create policy "merchant updates inquiry" on public.inquiries for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "buyer or merchant reads quotes" on public.quotations for select to authenticated using (buyer_id=auth.uid() or public.is_org_member(organization_id));
create policy "merchant creates quotes" on public.quotations for insert to authenticated with check (public.is_org_member(organization_id));
create policy "merchant updates quotes" on public.quotations for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id));
create policy "buyer or merchant reads orders" on public.orders for select to authenticated using (buyer_id=auth.uid() or public.is_org_member(organization_id));
create policy "buyer reads order items" on public.order_items for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and (o.buyer_id=auth.uid() or public.is_org_member(o.organization_id))));
create policy "buyer reads own payments" on public.payment_transactions for select to authenticated using (buyer_id=auth.uid());
create policy "org managers read audit" on public.audit_logs for select to authenticated using (organization_id is not null and public.is_org_manager(organization_id));

insert into public.categories(name,slug) values
('Fashion & Textiles','fashion-textiles'),('Home & Living','home-living'),('Art & Crafts','art-crafts'),('Beauty & Care','beauty-care'),('Food & Pantry','food-pantry'),('Leather Goods','leather-goods')
on conflict(slug) do nothing;
