-- Printoo Railway PostgreSQL schema.
-- Auth remains in Supabase, so user IDs are UUID values without auth.users FKs.
-- Files remain in private Supabase Storage; this database stores metadata only.

create extension if not exists pgcrypto;

do $$ begin create type public.shop_status as enum ('pending', 'active', 'suspended'); exception when duplicate_object then null; end $$;
do $$ begin create type public.shop_member_role as enum ('owner', 'staff'); exception when duplicate_object then null; end $$;
do $$ begin create type public.order_status as enum ('new', 'accepted', 'printing', 'ready', 'completed', 'cancelled'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded'); exception when duplicate_object then null; end $$;
do $$ begin create type public.payment_method as enum ('online', 'counter'); exception when duplicate_object then null; end $$;

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(), slug text not null unique,
  name text not null check (char_length(name) between 2 and 120), logo_path text,
  address text, phone text, email text, operating_hours jsonb not null default '{}'::jsonb,
  status public.shop_status not null default 'pending', created_by uuid not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.shop_users (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null, role public.shop_member_role not null default 'staff', created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);
create table if not exists public.shop_settings (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  retention_minutes integer not null default 360 check (retention_minutes in (30, 60, 180, 360, 720, 1440)),
  currency_code char(3) not null default 'INR', timezone text not null default 'Asia/Kolkata',
  allow_counter_payment boolean not null default true, allow_online_payment boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.shop_payment_details (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  method text not null check (method in ('upi', 'bank', 'qr')),
  account_holder_name text,
  bank_name text,
  account_number text,
  ifsc_code text,
  upi_id text,
  qr_storage_path text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.shop_services (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100), service_key text not null,
  enabled boolean not null default true, metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (shop_id, service_key)
);
create table if not exists public.shop_pricing (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  service_key text not null, unit text not null check (unit in ('page', 'sheet', 'document', 'job')),
  amount numeric(12, 2) not null check (amount >= 0), enabled boolean not null default true,
  metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (shop_id, service_key)
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete restrict,
  order_number text not null unique, tracking_token_hash text not null unique,
  customer_name text not null check (char_length(customer_name) between 1 and 120), customer_mobile text not null,
  customer_email text, special_instructions text, collection_preference text,
  status public.order_status not null default 'new', payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending', estimated_total numeric(12, 2) not null default 0 check (estimated_total >= 0),
  locked_total numeric(12, 2) not null default 0 check (locked_total >= 0), original_total numeric(12, 2) not null default 0,
  revised_total numeric(12, 2) not null default 0, submitted_at timestamptz not null default now(), completed_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.order_files (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete restrict, storage_path text not null unique,
  original_name text not null, detected_mime_type text not null, file_size_bytes bigint not null check (file_size_bytes > 0),
  page_count integer check (page_count is null or page_count > 0), uploaded_at timestamptz not null default now(),
  expires_at timestamptz not null, retention_minutes integer not null default 360 check (retention_minutes in (2, 4, 5, 7, 10, 30, 60, 180, 360, 720, 1440)),
  deleted_at timestamptz, deletion_attempts integer not null default 0, deletion_claimed_at timestamptz, last_deletion_error text,
  created_at timestamptz not null default now()
);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  order_file_id uuid references public.order_files(id) on delete set null, description text not null, copies integer not null check (copies > 0),
  color_mode text not null check (color_mode in ('bw', 'color')), sides text not null check (sides in ('single', 'double')),
  paper_size text not null, orientation text not null check (orientation in ('portrait', 'landscape')), page_selection text not null default 'all',
  unit text not null, unit_price numeric(12, 2) not null check (unit_price >= 0), line_total numeric(12, 2) not null check (line_total >= 0),
  pricing_snapshot jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete restrict,
  shop_id uuid not null references public.shops(id) on delete restrict, provider text not null check (provider in ('razorpay', 'counter', 'upi')),
  provider_order_id text, provider_payment_id text, amount numeric(12, 2) not null check (amount >= 0),
  status public.payment_status not null default 'pending', idempotency_key text unique, raw_event jsonb, paid_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete restrict, from_status public.order_status, to_status public.order_status not null,
  changed_by uuid, note text, created_at timestamptz not null default now()
);
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  provider text not null default 'razorpay', provider_subscription_id text unique, plan_key text not null,
  status text not null default 'incomplete', current_period_start timestamptz, current_period_end timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(), shop_id uuid references public.shops(id) on delete set null, actor_user_id uuid,
  action text not null, entity_type text not null, entity_id uuid, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create table if not exists public.platform_admins (user_id uuid primary key, created_at timestamptz not null default now());
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(), provider text not null default 'razorpay', event_id text not null unique,
  event_type text not null, payload jsonb not null, signature text not null, received_at timestamptz not null default now(),
  processed_at timestamptz, processing_error text
);

create index if not exists shop_users_user_id_idx on public.shop_users(user_id);
create index if not exists shop_users_shop_id_idx on public.shop_users(shop_id);
create index if not exists shop_services_shop_id_idx on public.shop_services(shop_id);
create index if not exists shop_pricing_shop_id_idx on public.shop_pricing(shop_id);
create index if not exists orders_shop_status_created_idx on public.orders(shop_id, status, created_at desc);
create index if not exists orders_shop_payment_status_idx on public.orders(shop_id, payment_status);
create index if not exists orders_created_payment_idx on public.orders(created_at desc, payment_status);
create index if not exists order_files_expiry_idx on public.order_files(expires_at) where deleted_at is null;
create index if not exists payments_shop_created_idx on public.payments(shop_id, created_at desc);
create index if not exists audit_logs_shop_created_idx on public.audit_logs(shop_id, created_at desc);
create index if not exists shops_status_created_idx on public.shops(status, created_at desc);
create index if not exists subscriptions_status_created_idx on public.subscriptions(status, created_at desc);
create unique index if not exists payments_provider_order_unique_idx on public.payments(provider, provider_order_id) where provider_order_id is not null;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
do $$ declare table_name text; begin foreach table_name in array array['shops', 'shop_settings', 'shop_services', 'shop_pricing', 'shop_payment_details', 'orders', 'payments', 'subscriptions'] loop execute format('drop trigger if exists %I_updated_at on public.%I', table_name, table_name); execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name, table_name); end loop; end $$;

-- The API performs tenant authorization before every query. Railway PostgreSQL
-- has no Supabase auth.uid(), so RLS policies are intentionally not copied here.
