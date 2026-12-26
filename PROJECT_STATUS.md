# Printoo Project Status

Updated: 2026-12-26

## Completed phases

- [x] Phase 1 foundation: monorepo scaffolding, Supabase-ready configuration, initial database schema/RLS, authenticated shop registration, role-aware API middleware, and owner setup UI.
- [x] Phase 2 customer portal: mobile shop page, multi-document upload, content validation, PDF page counting, per-document settings, customer details, price estimate, order creation and secure tracking token.
- [x] Phase 2 pricing prerequisite: owner-only shop pricing API and UI for print rates and optional paper-size surcharges.
- [x] Phase 3/4 owner operations: real order dashboard, protected order detail, status transitions/history, short-lived signed document URLs, one-tap print-only document action, audited price revisions and retryable storage cleanup worker.
- [x] Document privacy controls: customer-selected 2/4/5/7/10 minute per-file retention, customer manual deletion from tracking, and one-minute cleanup cadence.
- [x] Owner authentication UI: email/password plus Google OAuth redirect into the shop setup flow.

## Pending phases

- [x] Phase 5: Razorpay checkout creation, server-side verification, webhook idempotency and counter-payment reconciliation.
- [x] Phase 6: server-authorized super admin panel, shop moderation, subscriptions and platform analytics.
- [x] Phase 7: authorization, storage cleanup, payment and responsive regression tests.
- [ ] Phase 8: deployment configuration and production readiness checks are prepared; live Supabase/Razorpay/Vercel configuration remains.

## Known limitations

- Supabase and payment credentials are not available in this workspace, so external integrations are configuration-ready but not connected to a live project.
- Email confirmation settings can require a user to verify email and sign in before completing shop setup.
- A shop must configure its own pricing rules before customers can submit an order; no universal sample prices are inserted.
- Customer-initiated refunds and paid-order amount adjustments remain deferred; verified refund webhook reconciliation is included.
- Railway GitHub integration, a PostgreSQL service and a backend service were created, but the API still needs its final runtime settings and production environment variables before it is healthy.
- Production Supabase, Vercel, DNS and Razorpay accounts still require owner credentials and release approval.

## Database migration status

- Railway PostgreSQL is now the application database target. `database/railway/001_printoo_schema.sql` contains the consolidated Railway schema, indexes, triggers, retention fields and webhook idempotency table; it must still be executed once in the Railway PostgreSQL query tool.
- The backend now uses the `pg` driver through `backend/src/config/database.js`, while preserving the existing Supabase-style service interface and tenant authorization logic.
- Supabase Auth and private Storage remain connected services in this staged migration; the Railway schema intentionally has no `auth.users` or `auth.uid()` dependencies.
- The older files in `database/migrations/` remain the historical Supabase schema and must not be applied to Railway PostgreSQL.

## Integration status

- Supabase Auth: implemented in frontend and backend, pending project credentials.
- Google Auth: browser OAuth flow implemented; Supabase Google provider, Google Cloud client credentials and redirect allow-list still require configuration.
- Railway PostgreSQL: adapter and schema authored; schema execution and live connection verification are pending in the Railway project.
- Supabase Storage: private bucket, backend upload path, signed owner URLs and cleanup worker implemented; requires live Supabase configuration to execute.
- Document privacy: owner print action opens a short-lived signed URL in a print-only browser view without a download control; customers can choose 2/4/5/7/10 minutes or delete files immediately from the tracking link.
- Razorpay: implemented behind environment variables; requires live keys and webhook configuration.
- Super admin: implemented behind `platform_admins` membership checks; requires bootstrapping at least one verified Auth user.
- Deployment: GitHub repository `supportprintoo/printoo` is connected; Railway backend service/domain exists at `printeasebackend-production.up.railway.app`; Vercel SPA rewrite, production environment validation, `/api/v1/health`, `/api/v1/ready`, CI workflow and the release runbook are in place.
- QR rollout: owner QR page generates permanent shop-slug PNG/SVG codes, supports copy/download/print, and does not encode customer or document data.
- Visual system: refreshed landing page, demo preview and owner shell with glass surfaces, gradient accents, animated ambient motion, expanded product/how-it-works/security descriptions, responsive mobile/tablet layouts, mobile owner navigation, keyboard focus styling and reduced-motion support.
- Regression coverage: tenant-role helpers, admin validation, cleanup success/retry behavior, payment HMAC, file signatures, pricing and order transitions are automated; browser smoke checks cover mobile home layout, desktop login layout and protected admin routing.

## Verification

- `npm test`: passed (21 backend unit tests covering tenant access, admin validation, storage cleanup success/retry, production env validation, customer retention validation, slug normalization, file signatures, pricing, status transitions, cleanup configuration and payment HMAC verification).
- `npm run build`: passed for frontend and backend.
- Visual refresh build: passed; the existing non-blocking Vite bundle-size warning remains.
- Local API smoke test: `GET /api/v1/health` returned `{"status":"ok","service":"printease-api"}`; `/api/v1/ready` correctly returned 503 without Supabase credentials; order validation returned a safe structured 400 response.
- Railway smoke test: the generated domain is currently unhealthy until the backend runtime settings, Railway `DATABASE_URL`, Supabase variables and schema execution are finalized.
- Frontend build emits a non-blocking bundle-size warning for the main application chunk; PDF parsing is lazy-loaded into a separate chunk.
- `npm install` reported one high-severity dependency advisory; the registry audit endpoint was unavailable during the follow-up check, so this should be rechecked in CI before deployment.

## Next development task

Apply the release runbook in `docs/deployment.md`: execute `database/railway/001_printoo_schema.sql` in Railway PostgreSQL, add the Railway `DATABASE_URL` plus Supabase variables to the API, fix the Railway service to use `npm run build` / `npm run start` inside `/backend`, then execute staging payment/upload/cleanup acceptance tests before the first production QR print batch.
