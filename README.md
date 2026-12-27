# Printoo

Printoo is a multi-tenant SaaS platform for QR-based document printing. Customers scan a shop QR code, upload documents and submit print orders; shop teams manage pricing and fulfilment from a protected dashboard.

## Current implementation

Phases 1–8 are implemented as a deployment-ready application foundation:

- React/Vite/Tailwind customer and owner shell in `frontend/`.
- Express REST API in `backend/`, versioned under `/api/v1`.
- Supabase Auth integration with server-side bearer-token verification.
- Email/password and Google OAuth owner authentication; Google registration redirects into the shop setup flow.
- Railway PostgreSQL adapter and schema for the multi-tenant domain model. Supabase remains the private document-storage provider during this staged migration.
- Shop registration, shop membership/role lookup, public shop lookup, and authenticated owner setup flow.
- Mobile customer order flow with multi-document upload, per-document print settings, backend price quotes, secure order submission and token-based tracking.
- Owner pricing setup for B&W/colour sides and optional paper-size surcharges.
- Owner order queue/detail, status transitions, short-lived signed document links, browser print view, audited price revisions and a retryable cleanup worker.
- Direct UPI intent payments: customers open their installed UPI app with the locked amount and shop UPI ID prefilled; owners verify the payment and mark it received. Counter-payment reconciliation remains available.
- Server-authorized super admin workspace for shop status management, aggregate analytics, subscription lifecycle state and user-role visibility.
- Owner QR management with permanent shop URLs, PNG/SVG downloads, copy URL and print poster workflow.
- Vercel SPA rewrites, Railway service configuration, production environment validation, readiness endpoint and CI verification workflow.

## Prerequisites

- Node.js 20+
- A Railway PostgreSQL service
- A Supabase project with email/password authentication enabled and a private `printease-documents` storage bucket

## Local setup

1. Copy `.env.example` to `.env` for backend variables, and copy `frontend/.env.example` to `frontend/.env` for Vite variables. Provide the Railway `DATABASE_URL` and Supabase project URL/anon key in the backend; keep the service-role key only in the backend `.env`.
2. Apply `database/railway/001_printoo_schema.sql`, then `database/railway/002_shop_payment_details.sql`, then `database/railway/003_upi_payments.sql` to Railway PostgreSQL. The old files in `database/migrations/` are the Supabase/Postgres history and should not be applied to the Railway database because they include Supabase-specific Auth/RLS/storage dependencies.
3. Install dependencies with `npm install`.
4. Start both applications with `npm run dev`.

The frontend runs on Vite's default port (`5173`) and the API runs on port `4000` unless overridden.

### Frontend preview without credentials

Run `npm --workspace frontend run dev`, then open `http://localhost:5173/demo`. This route is a clearly labeled, read-only frontend preview with seeded shop, order, pricing and upload data; it does not call Supabase or create real orders.

## Security notes

- Never put `SUPABASE_SERVICE_ROLE_KEY` in frontend variables or commit it.
- Uploaded documents use the private `printease-documents` storage bucket, backend authorization and short-lived signed URLs; permanent public document URLs are not used.
- RLS is enabled for tenant-owned tables. The backend also verifies the authenticated user and shop membership before protected operations.
- Direct UPI payments do not require Razorpay credentials. A `upi://pay` link cannot prove that money was received, so the shop owner must verify the payment in their UPI app and mark the order paid from the protected dashboard.
- Bootstrap platform access by inserting the first verified Supabase Auth user into `platform_admins`; `/admin` is unavailable to ordinary shop users.

See `docs/architecture.md`, `docs/database.md`, `docs/api.md`, `docs/deployment.md`, and `PROJECT_STATUS.md` for implementation and release details.
