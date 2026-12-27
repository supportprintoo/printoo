-- Printoo owner onboarding payment-receiving details.
-- Apply after 001_printoo_schema.sql.

create table if not exists public.shop_payment_details (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  method text not null check (method in ('upi', 'bank', 'qr')),
  account_holder_name text,
  bank_name text,
  account_number text,
  ifsc_code text,
  upi_id text,
  qr_storage_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists shop_payment_details_updated_at on public.shop_payment_details;
create trigger shop_payment_details_updated_at before update on public.shop_payment_details for each row execute function public.set_updated_at();

-- Make UPI available for direct payment intents on databases created from an older schema.
alter table public.payments drop constraint if exists payments_provider_check;
alter table public.payments add constraint payments_provider_check check (provider in ('razorpay', 'counter', 'upi'));
