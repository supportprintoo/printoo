# PrintEase Database

The canonical schema is `database/migrations/202612230001_initial_schema.sql`, followed by forward migrations `database/migrations/202612230002_order_operations.sql`, `database/migrations/202612230003_payment_events.sql` and `database/migrations/202612230004_admin_indexes.sql`.

## Tenant model

`shops` is the tenant root. Tenant-owned records carry `shop_id` directly or reach it through `orders`. `shop_users` maps Supabase Auth users to shops and stores the explicit `owner` or `staff` role. RLS helper functions use these memberships and a `platform_admins` allow-list; client input never controls tenant scope.

## Sensitive data

Order tracking uses a SHA-256 token hash in `orders.tracking_token_hash`; the raw token is returned only at creation time by the API. Uploaded documents are represented by `order_files` and are intended for a private Supabase Storage bucket in Phase 3. Storage object paths are not treated as an authorization boundary.

## Price locking

`order_items` stores the selected settings plus `unit_price` and `line_total`. `orders` stores `estimated_total` and `locked_total`, allowing later pricing changes without mutating historical orders. The owner edit workflow will append an audit record and retain original/revised totals.

Phase 3 adds `orders.original_total`/`revised_total` and a claim timestamp for expired file deletion. The cleanup claim function uses row locks with `SKIP LOCKED` so multiple worker instances do not process the same file at once.

The Railway payment schema supports `upi`, `counter` and legacy `razorpay` provider records. Direct UPI intent attempts are idempotent by order, and the owner confirmation is audited. A `upi://pay` link cannot itself provide bank settlement confirmation.

Phase 6 adds status/time indexes for platform shop, subscription and order analytics queries. The admin service returns aggregate business metadata and never selects order files or storage paths.

## Migration policy

Create one forward-only timestamped migration per schema change. Apply migrations in CI/production with a controlled Supabase workflow; do not edit an already-applied migration.
