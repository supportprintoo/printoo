-- PrintEase Phase 3: owner fulfilment, price revisions and cleanup claims.
-- This migration is forward-only and should be applied after 202612230001.

alter table public.orders
  add column if not exists original_total numeric(12, 2),
  add column if not exists revised_total numeric(12, 2);

update public.orders
set original_total = coalesce(original_total, locked_total),
    revised_total = coalesce(revised_total, locked_total)
where original_total is null or revised_total is null;

alter table public.orders
  alter column original_total set default 0,
  alter column revised_total set default 0,
  alter column original_total set not null,
  alter column revised_total set not null;

alter table public.order_files
  add column if not exists deletion_claimed_at timestamptz;

create or replace function public.claim_expired_order_files(batch_size integer default 50)
returns setof public.order_files
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate public.order_files;
begin
  for candidate in
    select *
    from public.order_files
    where deleted_at is null
      and expires_at <= now()
      and (deletion_claimed_at is null or deletion_claimed_at < now() - interval '15 minutes')
    order by expires_at asc
    limit greatest(1, least(coalesce(batch_size, 50), 500))
    for update skip locked
  loop
    update public.order_files
    set deletion_claimed_at = now(),
        deletion_attempts = deletion_attempts + 1
    where id = candidate.id
    returning * into candidate;
    return next candidate;
  end loop;
end;
$$;
