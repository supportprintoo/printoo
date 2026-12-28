# PrintEase Architecture Review

## Repository review

The starting repository was empty apart from `outputs/` and `work/`. No application code, package manifests, database migrations or deployment configuration were present, so the project has been initialized as a small npm-workspaces monorepo.

## Runtime boundaries

- `frontend/`: public customer routes and authenticated owner/admin shells. It only receives the Supabase public URL/anon key and talks to the API through Axios.
- `backend/`: Express API, authentication verification, authorization and business services. The service-role key is server-only.
- `database/`: versioned PostgreSQL migrations and seed material. RLS is the database enforcement layer; backend membership checks are a second layer.
- `docs/`: architecture, data model and API conventions.

## Phase 1 decisions

1. Supabase Auth owns credentials and issues JWTs. The API verifies the bearer token with Supabase before protected operations.
2. Tenant membership lives in `shop_users`; an authenticated user may belong to multiple shops in future, while each membership has an explicit owner/staff role.
3. Platform admin access is represented by a separate `platform_admins` table instead of trusting a client-supplied role.
4. Shops have a stable unique slug for QR URLs. Public shop lookup only returns active-shop presentation data.
5. Orders and files are included in the initial schema so later phases can add behavior without changing tenant boundaries. Order pricing is stored as locked snapshots, separate from live shop pricing.
6. Currency is stored as `numeric(12,2)` and the application layer will use integer minor units for calculations when the pricing engine is added.

## Implementation sequence

1. Foundation: complete (this session).
2. Customer ordering: public shop page, upload validation, draft order and preference capture.
3. Backend business logic: pricing engine, private storage/signed URLs and controlled manual deletion.
4. Owner operations: real-time order queue, secure document access, manual print workflow and audit history.
5. Commercial features: price management, direct UPI intent payments, owner-verified UPI receipt and counter payments.
6. Administration: shop lifecycle, subscriptions, analytics, support and job health.
7. Hardening: automated tenant-isolation, payment, storage and responsive tests.
8. Deployment: Vercel, Railway and production Supabase configuration.
