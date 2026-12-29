# Printoo Project Status

Updated: 2026-12-27

## Completed phases

- [x] Phase 1 foundation: monorepo scaffolding, Supabase-ready configuration, initial database schema/RLS, authenticated shop registration, role-aware API middleware, and owner setup UI.
- [x] Phase 2 customer portal: mobile shop page, multi-document upload, content validation, PDF page counting, per-document settings, customer details, price estimate, order creation and secure tracking token.
- [x] Phase 2 pricing prerequisite: owner-only shop pricing API and UI for print rates and optional paper-size surcharges.
- [x] Phase 3/4 owner operations: real order dashboard, protected order detail, status transitions/history, short-lived signed document URLs, one-tap print-only document action, audited price revisions and digital print receipts.
- [x] Document privacy controls: private storage and customer-requested manual deletion from tracking; automatic document deletion has been removed.
- [x] Owner authentication UI: email/password plus Google OAuth redirect into the shop setup flow.
- [x] Public entry flow: removed seeded demo routes/options; owners now use real email/password registration or Google OAuth and return through `/login` with the same account.
- [x] Railway owner setup: backend CORS now supports both active frontend domains, so authenticated shop creation works from the primary URL and Railway preview alias.
- [x] Owner onboarding handoff: payment completion now passes the created shop directly to the dashboard, refreshes API membership state, retries the first order read, and keeps the overview refreshed every 5 seconds.
- [x] Printoo owner workspace refinement: unified sign-in/create-account screen, Google loading state and account selection prompt, immutable account email during shop setup, lowercase usernames, setup removed from the completed-shop navigation, collapsible desktop sidebar, active orders/payment/shop settings pages, polished dashboard cards, five-second live queue refresh and configured public QR links.
- [x] Public content: About Printoo section and footer with current-year all-rights-reserved notice.
- [x] Owner membership resolution fix: Railway `/auth/me` now includes `shop_id` when hydrating nested shop memberships; the previous omission caused every owner page to incorrectly show the empty-shop setup state.
- [x] Customer order submission fix: removed the browser multipart-header override, added visible required-field errors and estimate gating, clearer upload/network errors, and five-second order tracking refresh after submission.
- [x] Customer details validation: only customer name is required; mobile and email are optional, collection preference is a select menu, and the API accepts blank mobile values.
- [x] Customer form registration fix: forwarded React Hook Form refs through the reusable name and collection-preference controls so entered values are read correctly on submit.
- [x] Customer document submission fix: synchronized the selected-file list with the submit handler so uploaded documents remain available when the order is confirmed, including multi-file uploads up to the ten-file limit.
- [x] Multipart upload fix: removed the global JSON content type from the frontend API client so the browser supplies the multipart boundary and the backend receives uploaded documents correctly.
- [x] Printing workflow hardening: fixed customer tracking relation hydration, removed the owner web-page print action, added protected original-byte print streaming, preserved uploaded documents, and added digital print-request receipts.
- [x] Print workflow simplification: the customer tracking bar now has only “Document reached shop” and “Print done”; the owner’s single Print document action completes the order and writes the completion event.
- [x] Same-order additions: customers can add more documents from the tracking link, up to ten active documents, without scanning the shop QR again. Deleted documents free capacity.
- [x] Payment workflow separation: counter payment and direct UPI payment both require owner confirmation; Razorpay checkout/webhook confirmation is removed from the active payment flow.
- [x] Local print routing prototype: Printoo Bridge can discover multiple OS printers, save separate B&W/colour/default printer profiles, route jobs by colour mode and allow a per-order printer override.
- [x] Shop account deletion: the sidebar now opens a multi-question confirmation dialog; the backend validates the exact confirmation, removes owned-shop data and private storage objects, removes staff memberships, deletes platform-admin membership, and then deletes the Supabase Auth account.
- [x] Printer setup visibility: onboarding step four now shows separate Windows and macOS installer choices, printer-bridge connection checking, and a dashboard continuation action.
- [x] Printoo Bridge package flow: added a public `/bridge` package page, direct installer asset links, local health polling and automatic return to onboarding after the bridge starts; Electron packaging and tagged Windows/macOS CI release builds are configured.

## Pending phases

- [x] Phase 5: direct UPI intent payments, compulsory shop UPI ID, owner verification/mark-paid workflow and counter-payment reconciliation.
- [x] Phase 6: server-authorized super admin panel, shop moderation, subscriptions and platform analytics.
- [x] Phase 7: authorization, storage cleanup, payment and responsive regression tests.
- [x] Phase 8: Railway frontend/backend deployment, Supabase Auth/Storage, Google OAuth and production smoke checks completed.

## Known limitations

- Email confirmation settings can require a user to verify email and sign in before completing shop setup.
- A shop must configure its own pricing rules before customers can submit an order; no universal sample prices are inserted.
- Customer-initiated refunds and paid-order amount adjustments remain deferred; verified refund webhook reconciliation is included.
- Browser printing cannot change a local printer driver’s duplex, colour or copy settings. Printoo applies the selected paper size/orientation to image print preparation and keeps the original image intact; true unattended printer control requires a local Printoo print agent/native integration.
- Printoo Bridge release signing is now gated: macOS builds require a Developer ID Application certificate, hardened runtime and Apple notarization credentials before the workflow can publish an installer. The previous ad-hoc package must not be used for production.
- Direct UPI payment cannot prove bank settlement from a browser. Customers are sent to the shop UPI ID, then the owner verifies the transaction in the UPI app and marks the order paid.
- Google OAuth is currently in Google Cloud testing mode and is limited to the configured test user until the app is published/verified.
- Google’s account chooser title is owned by Google’s OAuth consent-screen configuration, not by React or Supabase client code. To replace the `sureqzqmimmtohcniben.supabase.co` label with `Printoo`, the Google Cloud OAuth consent screen application name must be set to `Printoo` for the connected OAuth client.

## Database migration status

- Railway PostgreSQL is now the application database target. `database/railway/001_printoo_schema.sql` and `database/railway/002_shop_payment_details.sql` were executed successfully; apply `database/railway/003_upi_payments.sql` before enabling direct UPI payment in production.
- The backend now uses the `pg` driver through `backend/src/config/database.js`, while preserving the existing Supabase-style service interface and tenant authorization logic.
- Supabase Auth and private Storage are connected services; the Railway schema intentionally has no `auth.users` or `auth.uid()` dependencies.
- The older files in `database/migrations/` remain the historical Supabase schema and must not be applied to Railway PostgreSQL.

## Integration status

- Supabase Auth: connected to the Printoo Supabase project; email and Google providers are enabled.
- Google Auth: Google Cloud OAuth client created, Supabase provider enabled, production callback configured, and `support.printoo@gmail.com` added as a test user.
- Railway PostgreSQL: schema executed and live readiness verified.
- Supabase Storage: private `printease-documents` bucket created; backend upload path and signed owner print access connected. Automatic cleanup is disabled by product decision.
- Document privacy: owner print action streams protected original bytes in a print-only browser frame without a download control; documents remain available until the customer or owner deletes them.
- Direct UPI: the customer UI opens a `upi://pay` intent with the locked amount and shop UPI ID; owner confirmation is audited. Razorpay is not used by the active customer or owner payment flow.
- Super admin: implemented behind `platform_admins` membership checks; requires bootstrapping at least one verified Auth user.
- Deployment: GitHub repository `supportprintoo/printoo` is connected; Railway backend is live at `https://printeasebackend-production.up.railway.app`; Railway frontend is live at `https://printeasefrontend-production.up.railway.app`; both Railway frontend domains target the Vite server's `$PORT` (currently 8080), production environment validation, `/api/v1/health`, `/api/v1/ready`, CI workflow and the release runbook are in place.
- QR rollout: owner QR page generates permanent shop-slug PNG/SVG codes, supports copy/download/print, and does not encode customer or document data.
- Visual system: refreshed landing page and owner shell with glass surfaces, gradient accents, animated ambient motion, expanded product/how-it-works/security descriptions, responsive mobile/tablet layouts, mobile owner navigation, keyboard focus styling and reduced-motion support.
- Regression coverage: tenant-role helpers, admin validation, cleanup success/retry behavior, payment HMAC, file signatures, pricing and order transitions are automated; browser smoke checks cover mobile home layout, desktop login layout and protected admin routing.

## Verification

- `npm test`: passed (22 backend unit tests covering tenant access, admin validation, storage cleanup regression behavior, production env validation, removed-retention validation, slug normalization, file signatures, pricing, status transitions, cleanup configuration and payment HMAC verification).
- `npm run build`: passed for frontend and backend.
- Visual refresh build: passed; the existing non-blocking Vite bundle-size warning remains.
- Local API smoke test: `GET /api/v1/health` returned `{"status":"ok","service":"printease-api"}`; `/api/v1/ready` correctly returned 503 without Supabase credentials; order validation returned a safe structured 400 response.
- Bridge package build: local macOS arm64 DMG and ZIP built successfully with Electron Builder; Windows and macOS release artifacts are configured in the `bridge-v0.1.0` GitHub Actions workflow.
- Bridge signing gate: `.github/workflows/bridge-release.yml` now fails closed when the required Apple certificate/API-key secrets are missing, preventing Gatekeeper-blocked macOS packages from being released.
- Windows signing gate: the NSIS build now requires a CA-issued Authenticode certificate through `WIN_CSC_LINK`/`WIN_CSC_KEY_PASSWORD`, preventing unsigned SmartScreen-blocked installers from being released.
- Railway smoke test: `/api/v1/health` returned `{"status":"ok","service":"printease-api"}` and `/api/v1/ready` returned `{"status":"ready","checks":{"postgres":true,"supabase_auth_storage":true}}`; the production frontend login page loads.
- Frontend build emits a non-blocking bundle-size warning for the main application chunk; PDF parsing is lazy-loaded into a separate chunk.
- Owner setup dashboard handoff fix: verified with a production frontend build and backend regression suite; the overview no longer depends on a stale membership lookup immediately after payment setup.
- `npm install` reported one high-severity dependency advisory; the registry audit endpoint was unavailable during the follow-up check, so this should be rechecked in CI before deployment.

## Next development task

Run a staging UPI payment and owner-confirmation acceptance test, then run a physical-printer test for duplex/colour/copies before the first production QR print batch.
