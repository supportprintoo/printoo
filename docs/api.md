# PrintEase API

Base path: `/api/v1`

Protected endpoints require `Authorization: Bearer <Supabase access token>`.

## Foundation endpoints

- `GET /health` — liveness check.
- `GET /auth/me` — returns the verified Supabase user and current shop memberships.
- `POST /shops` — authenticated user creates a shop and becomes its owner.
- `GET /shops/mine` — authenticated user retrieves their memberships and shops.
- `GET /shops/:slug` — public lookup of an active shop's safe presentation data.
- `POST /shops/:slug/quote` — public backend price estimate from the shop's configured rates.
- `POST /orders` — multipart order submission with up to 10 validated documents.
- `GET /orders/:token/status` — secure customer tracking lookup using the opaque token.
- `DELETE /orders/:token/documents` — customer-authorized deletion of all uploaded document objects using the opaque tracking token; order and payment records remain.
- `GET /owner/pricing?shop_id=<uuid>` — owner-only pricing rules.
- `POST /owner/pricing` — owner-only create/update of a shop-specific pricing rule.
- `PATCH /owner/pricing/:id` and `DELETE /owner/pricing/:id` — owner-only pricing maintenance.
- `GET /owner/orders?shop_id=<uuid>` — shop-member order queue with status/search filters.
- `GET /owner/orders/:id?shop_id=<uuid>` — shop-member order detail with five-minute signed document URLs.
- `PATCH /owner/orders/:id/status` — validates and records fulfilment status transitions.
- `PATCH /owner/orders/:id` — recalculates and audits revised print settings; paid orders cannot change total until a payment adjustment workflow exists.
- `POST /owner/orders/:id/payment/counter` — owner/staff marks a counter payment as received; the operation is idempotent and audited.
- `POST /owner/orders/:id/payment/upi` — owner/staff confirms a UPI payment after checking their UPI app; the operation is idempotent and audited.
- `POST /orders/:token/payments/upi-intent` — server creates a direct `upi://pay` intent using the locked backend amount and the shop's compulsory UPI ID.
- `POST /orders/:token/payments/razorpay` — server creates a Razorpay order from the locked backend amount.
- `POST /orders/:token/payments/razorpay/verify` — server verifies checkout signature and provider payment state before marking the order paid.
- `POST /payments/razorpay/webhook` — raw-body Razorpay webhook endpoint with signature verification and durable event idempotency.
- `GET /admin/me` — server-authorized platform admin identity check.
- `GET /admin/analytics?days=30` — aggregate shop, order, payment and subscription analytics.
- `GET /admin/shops?status=active&search=...` — platform shop list without document content.
- `PATCH /admin/shops/:id/status` — audited shop approval, suspension or reactivation.
- `GET /admin/subscriptions` and `PATCH /admin/subscriptions/:id` — subscription lifecycle management.
- `GET /admin/users` — authenticated user and shop-role summary from Supabase Auth; document contents are excluded.

`POST /shops` validates `name`, `slug`, address and contact fields with Zod. The server derives the owner from the verified token and never accepts a user ID, role or privileged shop status from the request.

`POST /orders` uses Multer memory limits, verifies file signatures instead of trusting MIME types/extensions, counts PDF pages where possible, stores files in the private `printease-documents` bucket and stores only a SHA-256 hash of the customer tracking token. Customers can choose 2, 4, 5, 7 or 10 minutes of document retention per order. The final order amount is calculated again on the server from the shop's pricing rules.

The cleanup worker is enabled with `CLEANUP_ENABLED=true` and uses `CLEANUP_CRON` (default `* * * * *`, once per minute). It claims expired files with `FOR UPDATE SKIP LOCKED`, removes the storage object, verifies that it is gone, records `deleted_at`, and clears the claim for retry on failure. Customer-selected 2/4/5/7/10 minute retention is stored per file; the worker removes it on the first minute tick after expiry.

The frontend never submits a payment amount or payment status as authoritative. The backend locks the order amount, creates the UPI intent, and only the authenticated shop owner can confirm receipt. Direct UPI links do not provide automatic provider confirmation or webhooks.

All `/admin/*` endpoints require both a valid Supabase bearer token and a matching row in `platform_admins`; shop owners and staff receive 403 responses.

Critical regression coverage includes tenant-role checks, admin validation, cleanup success/retry behavior, file-signature validation, pricing, order transitions and payment HMAC verification.

## Error shape

Errors are returned as `{ "error": { "code": "...", "message": "...", "details": {} } }`. Validation failures use HTTP 400, missing/invalid authentication uses 401, authorization failures use 403, conflicts use 409 and unexpected failures use 500 without leaking internal details.
