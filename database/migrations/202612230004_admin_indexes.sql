-- PrintEase Phase 6: indexes for platform administration queries.

create index if not exists shops_status_created_idx
  on public.shops(status, created_at desc);

create index if not exists subscriptions_status_created_idx
  on public.subscriptions(status, created_at desc);

create index if not exists orders_created_payment_idx
  on public.orders(created_at desc, payment_status);
