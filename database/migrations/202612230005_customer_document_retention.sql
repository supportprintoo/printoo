-- PrintEase: customer-selected document retention and per-file retention audit.
-- Apply after 202612230004_admin_indexes.sql.

alter table public.order_files
  add column if not exists retention_minutes integer;

update public.order_files files
set retention_minutes = coalesce(settings.retention_minutes, 360)
from public.shop_settings settings
where settings.shop_id = files.shop_id
  and files.retention_minutes is null;

update public.order_files
set retention_minutes = 360
where retention_minutes is null;

alter table public.order_files
  alter column retention_minutes set default 360,
  alter column retention_minutes set not null;

alter table public.order_files
  drop constraint if exists order_files_retention_minutes_check;

alter table public.order_files
  add constraint order_files_retention_minutes_check
  check (retention_minutes in (2, 4, 5, 7, 10, 30, 60, 180, 360, 720, 1440));
