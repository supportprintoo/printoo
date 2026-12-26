-- PrintEase Phase 5: durable Razorpay webhook idempotency.

create table public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'razorpay',
  event_id text not null unique,
  event_type text not null,
  payload jsonb not null,
  signature text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text
);

create unique index payments_provider_order_unique_idx
  on public.payments(provider, provider_order_id)
  where provider_order_id is not null;

alter table public.payment_webhook_events enable row level security;

create policy payment_webhook_events_admin_read
  on public.payment_webhook_events for select
  using (public.is_platform_admin());
