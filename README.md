# PrintEase

PrintEase is a multi-tenant SaaS platform for QR-based document printing. Customers scan a shop QR code, upload documents and submit print orders; shop teams manage pricing and fulfilment from a protected dashboard.

## Current implementation

Phases 1–8 are implemented as a deployment-ready application foundation:

- React/Vite/Tailwind customer and owner shell in `frontend/`.
- Express REST API in `backend/`, versioned under `/api/v1`.
- Supabase Auth integration with server-side bearer-token verification.
- PostgreSQL migration for the multi-tenant domain model and Row Level Security policies.
- Shop registration, shop membership/role lookup, public shop lookup, and authenticated owner setup flow.
- Mobile customer order flow with multi-document upload, per-document print settings, backend price quotes, secure order submission and token-based tracking.
- Owner pricing setup for B&W/colour sides and optional paper-size surcharges.
- Owner order queue/detail, status transitions, short-lived signed document links, browser print view, audited price revisions and a retryable cleanup worker.
- Razorpay checkout creation, server-side signature/provider verification, webhook idempotency and audited counter-payment reconciliation.
- Server-authorized super admin workspace for shop status management, aggregate analytics, subscription lifecycle state and user-role visibility.
- Owner QR management with permanent shop URLs, PNG/SVG downloads, copy URL and print poster workflow.
- Vercel SPA rewrites, Railway service configuration, production environment validation, readiness endpoint and CI verification workflow.

## Prerequisites

- Node.js 20+
- A Supabase project with email/password authentication enabled
- The Supabase SQL editor or Supabase CLI for applying migrations

## Local setup

1. Copy `.env.example` to `.env` for backend variables, and copy `frontend/.env.example` to `frontend/.env` for Vite variables. Provide the Supabase project URL and anon key in both files; keep the service-role key only in the root backend `.env`.
2. Apply `database/migrations/202612230001_initial_schema.sql`, then the numbered forward migrations in `database/migrations/` in order, including customer document retention migration `202612230005_customer_document_retention.sql`.
3. Install dependencies with `npm install`.
4. Start both applications with `npm run dev`.

The frontend runs on Vite's default port (`5173`) and the API runs on port `4000` unless overridden.

### Frontend preview without credentials

Run `npm --workspace frontend run dev`, then open `http://localhost:5173/demo`. This route is a clearly labeled, read-only frontend preview with seeded shop, order, pricing and upload data; it does not call Supabase or create real orders.

## Security notes

- Never put `SUPABASE_SERVICE_ROLE_KEY` in frontend variables or commit it.
- Uploaded documents use the private `printease-documents` storage bucket, backend authorization and short-lived signed URLs; permanent public document URLs are not used.
- RLS is enabled for tenant-owned tables. The backend also verifies the authenticated user and shop membership before protected operations.
- Keep `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` backend-only. Configure the Razorpay webhook to point to `/api/v1/payments/razorpay/webhook`.
- Bootstrap platform access by inserting the first verified Supabase Auth user into `platform_admins`; `/admin` is unavailable to ordinary shop users.

See `docs/architecture.md`, `docs/database.md`, `docs/api.md`, `docs/deployment.md`, and `PROJECT_STATUS.md` for implementation and release details.
