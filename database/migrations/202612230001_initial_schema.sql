-- PrintEase initial multi-tenant schema.
-- Apply with Supabase SQL editor/CLI. This migration intentionally contains
-- no sample prices: each shop must configure its own pricing in a later phase.

create extension if not exists pgcrypto;

insert into storage.buckets (id, name, public)
values ('printease-documents', 'printease-documents', false)
on conflict (id) do update set public = false;

create type public.shop_status as enum ('pending', 'active', 'suspended');
create type public.shop_member_role as enum ('owner', 'staff');
create type public.order_status as enum ('new', 'accepted', 'printing', 'ready', 'completed', 'cancelled');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.payment_method as enum ('online', 'counter');

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null check (char_length(name) between 2 and 120),
  logo_path text,
  address text,
  phone text,
  email text,
  operating_hours jsonb not null default '{}'::jsonb,
  status public.shop_status not null default 'pending',
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_users (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.shop_member_role not null default 'staff',
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);

create table public.shop_settings (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  retention_minutes integer not null default 360 check (retention_minutes in (30, 60, 180, 360, 720, 1440)),
  currency_code char(3) not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  allow_counter_payment boolean not null default true,
  allow_online_payment boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.shop_services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  service_key text not null,
  enabled boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, service_key)
);

create table public.shop_pricing (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  service_key text not null,
  unit text not null check (unit in ('page', 'sheet', 'document', 'job')),
  amount numeric(12, 2) not null check (amount >= 0),
  enabled boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, service_key)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete restrict,
  order_number text not null unique,
  tracking_token_hash text not null unique,
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  customer_mobile text not null,
  customer_email text,
  special_instructions text,
  collection_preference text,
  status public.order_status not null default 'new',
  payment_method public.payment_method not null,
  payment_status public.payment_status not null default 'pending',
  estimated_total numeric(12, 2) not null default 0 check (estimated_total >= 0),
  locked_total numeric(12, 2) not null default 0 check (locked_total >= 0),
  submitted_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete restrict,
  storage_path text not null unique,
  original_name text not null,
  detected_mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  page_count integer check (page_count is null or page_count > 0),
  uploaded_at timestamptz not null default now(),
  expires_at timestamptz not null,
  deleted_at timestamptz,
  deletion_attempts integer not null default 0,
  last_deletion_error text,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_file_id uuid references public.order_files(id) on delete set null,
  description text not null,
  copies integer not null check (copies > 0),
  color_mode text not null check (color_mode in ('bw', 'color')),
  sides text not null check (sides in ('single', 'double')),
  paper_size text not null,
  orientation text not null check (orientation in ('portrait', 'landscape')),
  page_selection text not null default 'all',
  unit text not null,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  pricing_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  shop_id uuid not null references public.shops(id) on delete restrict,
  provider text not null check (provider in ('razorpay', 'counter')),
  provider_order_id text,
  provider_payment_id text,
  amount numeric(12, 2) not null check (amount >= 0),
  status public.payment_status not null default 'pending',
  idempotency_key text unique,
  raw_event jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete restrict,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  provider text not null default 'razorpay',
  provider_subscription_id text unique,
  plan_key text not null,
  status text not null default 'incomplete',
  current_period_start timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops(id) on delete set null,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index shop_users_user_id_idx on public.shop_users(user_id);
create index shop_users_shop_id_idx on public.shop_users(shop_id);
create index shop_services_shop_id_idx on public.shop_services(shop_id);
create index shop_pricing_shop_id_idx on public.shop_pricing(shop_id);
create index orders_shop_status_created_idx on public.orders(shop_id, status, created_at desc);
create index orders_shop_payment_status_idx on public.orders(shop_id, payment_status);
create index order_files_expiry_idx on public.order_files(expires_at) where deleted_at is null;
create index payments_shop_created_idx on public.payments(shop_id, created_at desc);
create index audit_logs_shop_created_idx on public.audit_logs(shop_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array['shops', 'shop_settings', 'shop_services', 'shop_pricing', 'orders', 'payments', 'subscriptions'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', table_name, table_name);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', table_name, table_name);
  end loop;
end;
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function public.is_shop_member(target_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_admin()
    or exists (select 1 from public.shop_users where shop_id = target_shop_id and user_id = auth.uid());
$$;

create or replace function public.is_shop_manager(target_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_admin()
    or exists (
      select 1 from public.shop_users
      where shop_id = target_shop_id and user_id = auth.uid() and role = 'owner'
    );
$$;

alter table public.shops enable row level security;
alter table public.shop_users enable row level security;
alter table public.shop_settings enable row level security;
alter table public.shop_services enable row level security;
alter table public.shop_pricing enable row level security;
alter table public.orders enable row level security;
alter table public.order_files enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.order_status_history enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.platform_admins enable row level security;

create policy shops_public_read_active on public.shops for select using (status = 'active' or public.is_shop_member(id));
create policy shops_owner_insert on public.shops for insert with check (created_by = auth.uid());
create policy shops_manager_update on public.shops for update using (public.is_shop_manager(id)) with check (public.is_shop_manager(id));

create policy shop_users_self_or_manager_read on public.shop_users for select using (user_id = auth.uid() or public.is_shop_manager(shop_id));
create policy shop_users_manager_write on public.shop_users for all using (public.is_shop_manager(shop_id)) with check (public.is_shop_manager(shop_id));

create policy shop_settings_member_read on public.shop_settings for select using (public.is_shop_member(shop_id));
create policy shop_settings_manager_write on public.shop_settings for all using (public.is_shop_manager(shop_id)) with check (public.is_shop_manager(shop_id));
create policy shop_services_public_read_enabled on public.shop_services for select using (enabled or public.is_shop_member(shop_id));
create policy shop_services_manager_write on public.shop_services for all using (public.is_shop_manager(shop_id)) with check (public.is_shop_manager(shop_id));
create policy shop_pricing_member_read on public.shop_pricing for select using (public.is_shop_member(shop_id));
create policy shop_pricing_manager_write on public.shop_pricing for all using (public.is_shop_manager(shop_id)) with check (public.is_shop_manager(shop_id));

create policy orders_member_read on public.orders for select using (public.is_shop_member(shop_id));
create policy orders_member_write on public.orders for all using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy order_files_member_read on public.order_files for select using (public.is_shop_member(shop_id));
create policy order_files_member_write on public.order_files for all using (public.is_shop_member(shop_id)) with check (public.is_shop_member(shop_id));
create policy order_items_member_read on public.order_items for select using (exists (select 1 from public.orders where orders.id = order_items.order_id and public.is_shop_member(orders.shop_id)));
create policy order_items_member_write on public.order_items for all using (exists (select 1 from public.orders where orders.id = order_items.order_id and public.is_shop_member(orders.shop_id))) with check (exists (select 1 from public.orders where orders.id = order_items.order_id and public.is_shop_member(orders.shop_id)));
create policy payments_member_read on public.payments for select using (public.is_shop_member(shop_id));
create policy payments_manager_write on public.payments for all using (public.is_shop_manager(shop_id)) with check (public.is_shop_manager(shop_id));
create policy order_status_member_read on public.order_status_history for select using (public.is_shop_member(shop_id));
create policy order_status_member_write on public.order_status_history for insert with check (public.is_shop_member(shop_id));
create policy subscriptions_manager_read on public.subscriptions for select using (public.is_shop_manager(shop_id));
create policy subscriptions_manager_write on public.subscriptions for all using (public.is_shop_manager(shop_id)) with check (public.is_shop_manager(shop_id));
create policy audit_logs_member_read on public.audit_logs for select using (public.is_shop_member(shop_id) or public.is_platform_admin());
create policy audit_logs_insert_authenticated on public.audit_logs for insert with check (actor_user_id = auth.uid() and (shop_id is null or public.is_shop_member(shop_id)));
create policy platform_admins_self_read on public.platform_admins for select using (user_id = auth.uid());

-- Customers never receive direct storage access. The backend uses the service
-- role after validating shop/order ownership and returns only short-lived URLs
-- in later owner workflows.

-- No sample shop, staff account or pricing row is inserted here.
