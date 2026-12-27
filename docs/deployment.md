# Printoo deployment runbook

This repository is structured for a Vercel frontend, a Railway API/worker service and Railway PostgreSQL. Supabase remains the Auth provider and private document-storage provider in this staged migration. External deployment is intentionally not performed from this workspace because it requires the project owner’s accounts, domains and production secrets.

## 1. Railway PostgreSQL production database

1. Create a PostgreSQL service in the Railway project.
2. Open the PostgreSQL service's **Connect** panel and copy its private `DATABASE_URL` reference into the API service's variables. Do not paste it into frontend variables or commit it.
3. Open the PostgreSQL query tool, or connect with `psql`, and apply `database/railway/001_printoo_schema.sql` once, then apply `database/railway/002_shop_payment_details.sql` and `database/railway/003_upi_payments.sql` for the owner UPI onboarding and direct-payment flow.
4. Confirm the core tables exist with `select to_regclass('public.shops'), to_regclass('public.orders');`.
5. Keep the schema file under version control. Do not run migrations automatically from the web-service start command.

The Railway schema intentionally does not create Supabase `auth.users` foreign keys or Supabase RLS policies. The API verifies the Supabase bearer token and checks shop membership before every protected query. If a future migration replaces Supabase Auth, add database-native roles/RLS as a separate planned change.

## 2. Supabase Auth and private document storage

1. Create or keep the Supabase project and enable email/password Auth.
2. Confirm the `printease-documents` bucket is private. The app stores only file metadata in Railway PostgreSQL and continues to issue short-lived signed URLs through Supabase Storage.
3. Create the first platform administrator in Supabase Auth, then insert that verified user UUID into `public.platform_admins` in Railway PostgreSQL using a protected SQL session. Do not expose service-role credentials to the browser.
4. Configure the Auth Site URL and redirect URLs for the production frontend, including the Vercel preview URL used for release testing.

Email/password and Google sign-in are both wired into the Printoo login/register screen. For email sign-in, enable the **Email** provider in Supabase Authentication and choose whether email confirmation is required. For Google sign-in:

1. In Google Cloud Console, create a Web OAuth client.
2. Add the Supabase callback URL `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI.
3. In Supabase Dashboard → Authentication → Providers → Google, enable Google and enter the Google Client ID and Client Secret.
4. In Supabase Dashboard → Authentication → URL Configuration, set the Site URL to the frontend URL and allow these exact redirects:

```text
http://localhost:5173/owner/setup
http://localhost:5173/owner
https://<your-vercel-domain>/owner/setup
https://<your-vercel-domain>/owner
```

The registration page sends a new Google user directly to `/owner/setup`, where the authenticated user can create the shop. The app uses Supabase's browser OAuth flow with an explicit `redirectTo`; those URLs must be present in the Supabase allow-list.

## 3. Railway API service

Create a Railway service from the repository root. The included `railway.json` uses:

- Build: `npm ci`
- Start: `npm run start` when the service root is `backend/`, or `npm --workspace backend run start` when the service root is the repository root.
- Liveness: `/api/v1/health`

Railway’s current configuration-as-code guidance favors a `.railway/railway.ts` definition for newly created services. The checked-in `railway.json` remains a readable compatibility configuration; if the Railway project creates a new service that requires the newer IaC format, mirror these same build, start, healthcheck and restart settings there.

Set these Railway variables:

```text
NODE_ENV=production
FRONTEND_ORIGIN=https://printease.in
DATABASE_URL=${{Postgres.DATABASE_URL}}
DATABASE_SSL=require
SUPABASE_URL=...
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
RAZORPAY_API_BASE_URL=https://api.razorpay.com
CLEANUP_ENABLED=true
CLEANUP_CRON=* * * * *
```

Railway supplies `PORT`; the API listens on it. Keep the service at one replica while `CLEANUP_ENABLED=true`, or move cleanup to a dedicated single-replica worker before horizontally scaling the API so multiple schedulers do not process the same batch unnecessarily. Use `/api/v1/ready` for an operational readiness check after the Railway schema, Supabase credentials and service variables are in place. It must report both `postgres: true` and `supabase_auth_storage: true`.

Do not run database migrations automatically in the web service start command. Apply and verify migrations before promoting a release.

## 4. Vercel frontend

Set the Vercel project root directory to `frontend/`:

- Build command: `npm run build`
- Output directory: `dist`
- `VITE_API_BASE_URL=https://api.printease.in/api/v1`
- `VITE_PUBLIC_APP_URL=https://printease.in`
- `VITE_SUPABASE_URL=...`
- `VITE_SUPABASE_ANON_KEY=...`

`frontend/vercel.json` rewrites client-side React Router paths to `index.html`, so direct visits to `/shop/:slug`, `/order/:token` and `/admin` do not become static-host 404s.

## 5. Domains and payment webhook

1. Point `printease.in` (and the chosen `www` policy) to Vercel.
2. Point `api.printease.in` to Railway and use HTTPS.
3. Set `FRONTEND_ORIGIN` to the exact frontend origin; do not use `*` with credentialed CORS.
4. Configure the Razorpay webhook URL as `https://api.printease.in/api/v1/payments/razorpay/webhook` and keep the webhook secret equal to `RAZORPAY_WEBHOOK_SECRET`.
5. Verify the webhook with a test payment before enabling online payments for shops.

## 6. QR rollout

Shop slugs are permanent public identifiers. After a shop is configured, an owner can open `/owner/qr` to generate the shop QR, download PNG/SVG assets, copy the URL, or print a poster. The QR contains only `https://printease.in/shop/<slug>`; it never contains customer, order or document data.

Before printing a production batch, verify:

- the QR resolves on a phone using mobile data;
- the shop is active and has at least one configured price rule;
- the shop’s retention and payment settings are visible as intended;
- the printed QR still resolves after a frontend deployment.

## 7. Release checklist

- `npm ci`, `npm test` and `npm run build` pass in CI.
- `/api/v1/health` returns `200` and `/api/v1/ready` returns `200` after the Railway schema is applied and Supabase is reachable.
- `database/railway/001_printoo_schema.sql` is applied and the storage bucket is private.
- No service-role, Razorpay secret or webhook secret is present in Vercel variables.
- Customer QR, order upload, owner signed-document access, payment verification and cleanup are tested in a staging shop.
- A rollback target is identified before production promotion.
