# Threadform Studio

A web-based 2D apparel customization and manufacturing quotation workspace. The monorepo includes an interactive design studio, an order API, and a sample vector export worker.

## Project structure

| Path | Purpose |
| --- | --- |
| `apps/web` | Next.js studio with placement zones, artwork editing, print settings, and manual saves |
| `apps/admin` | Independent Next.js admin workspace with dashboard, catalog, orders, production, pricing, and exports |
| `apps/api` | NestJS order API, PostgreSQL migrations, and sample seeds |
| `apps/export-worker` | BullMQ worker for sample PDF/SVG exports and optional native-template copies |
| `packages/shared` | Shared TypeScript domain enums and schema factory |
| `infra` | Local PostgreSQL and Redis Docker Compose services |
| `docs` | Requirements, architecture decisions, and delivery plans |

## Prerequisites

- Node.js 26 and npm 11
- Docker with Docker Compose for the local database and queue
- PowerShell examples below assume you are in the repository root

## Start the studio

Install dependencies once.

```powershell
npm ci
npm run dev:web
```

Open the URL printed by Next.js, normally `http://localhost:3000`.
The studio works independently of PostgreSQL and Redis. Designs are currently saved in the browser's local storage through **Save design** or **Save as**.

## Start the admin workspace

In a separate terminal, run `npm run dev:admin`. Open `http://localhost:3001`.
The admin app currently uses browser-local preview data. Its changes do not affect production records.

The studio and admin link to each other using `NEXT_PUBLIC_ADMIN_URL` and
`NEXT_PUBLIC_STUDIO_URL` respectively. Set these in the corresponding app's
environment when deploying to different origins.

### Apparel catalog

Start PostgreSQL, apply the migrations and start the API as described below.
Then open `http://localhost:3001/admin/catalog` to create or edit templates,
size measurements in millimeters, per-size USD prices, per-garment add-ons
and minimum order quantities. Archive and restore templates from the list.
Catalog changes persist in PostgreSQL and are used by order quoting.

The customer gallery is at `http://localhost:3000/gallery`. It filters active
templates by silhouette, fabric, GSM range, print method, MOQ tier and lead time.
Set fabric and estimated lead time in the admin template editor. Unspecified
values remain visible under the corresponding “Not specified” filters.

### Profiles and Brand Kits

Apply `apps/api/src/db/migrations/007_profiles_and_brand_kits.sql` before using
`http://localhost:3000/profile`. The optional local sample record is in
`apps/api/src/db/seeds/002_sample_profile.sql`. Profiles currently select an
existing active user in the local workspace. Registration and sign-in remain
deferred, so this workspace is intended for local development.

Brand kits store Pantone swatches, PNG/SVG logos and neck-label artwork, a default
kit, and archived kits. In the studio, choose **Apply brand kit** after selecting
a profile. Artwork versions referenced by saved designs remain available after a
kit is edited.

The catalog imports and exports UTF-8 CSV files. Use **CSV template** to download
an example. Each SKU has a `TEMPLATE` row, one or more `SIZE` rows, and optional
`ADDON` rows. Measurements are in millimeters and prices in USD. Import validates
the file before showing a confirmation. Errors include row and column details
and can be downloaded as CSV. Files are limited to 1 MB and 5,000 data rows.
Matching SKUs are updated, replacing their size and add-on lists. New SKUs are
created. The import is transactional. Older `sizes_json` / `addons_json` exports
are also accepted. Set `API_BASE_URL` in the admin
process if the API is not on `http://localhost:4000`. The API remains intended
for local development.

## Start the API and local services

Start PostgreSQL and Redis in another terminal.

```powershell
docker compose -f infra/docker-compose.yml up -d
```

Once PostgreSQL is ready, apply the migrations in order and load the optional sample catalog and FX rates.

```powershell
Get-Content -Raw apps/api/src/db/migrations/001_catalog_and_orders.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
Get-Content -Raw apps/api/src/db/migrations/002_order_quote_snapshot.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
Get-Content -Raw apps/api/src/db/migrations/003_quote_expiration.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
Get-Content -Raw apps/api/src/db/migrations/004_payments_and_notifications.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
Get-Content -Raw apps/api/src/db/migrations/005_placement_and_print_rules.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
Get-Content -Raw apps/api/src/db/migrations/006_gallery_facets.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
Get-Content -Raw apps/api/src/db/migrations/007_profiles_and_brand_kits.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
Get-Content -Raw apps/api/src/db/seeds/001_sample_sizes_and_fx.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
```

The API automatically loads the repository root `.env`. Set `DATABASE_URL` there
using your local PostgreSQL connection details. `.env.example` contains example values.
An `apps/api/.env` file can override the root file, and variables already set in
the process environment take precedence over both. Restart the API after editing
an environment file.

```powershell
npm run dev:api
```

The API listens on `http://localhost:4000` by default. See [Order API](apps/api/src/modules/orders/README.md) for request examples. The sample seed does not create users or designs, so create those records before submitting orders. The API is currently intended for local development.

Open `http://localhost:3000/orders` to look up an order, record a manual payment, or open WhatsApp.
Set `API_BASE_URL` in the web process if the API is elsewhere. Set
`NEXT_PUBLIC_WHATSAPP_NUMBER` to the destination number including country code to open a specific
WhatsApp contact. Without it, WhatsApp opens its contact picker.

For transactional email, set `RESEND_API_KEY` and `EMAIL_FROM` in the API process environment.
The sender must be accepted by Resend. Without these values, notifications remain in the database
outbox until delivery is enabled. The API polls the outbox and retries failed deliveries up to five times.
Manual payment confirmation records a business audit entry. Admin identity verification remains deferred.

## Run the export worker

Build the worker and run a direct sample without Redis.

```powershell
npm run build --workspace=@apparel/export-worker
npm run sample --workspace=@apparel/export-worker
```

For queued jobs, start Redis with Compose, then run the worker and enqueue a sample from separate terminals.

```powershell
$env:REDIS_URL = "redis://localhost:6379"
npm run worker --workspace=@apparel/export-worker
```

```powershell
$env:REDIS_URL = "redis://localhost:6379"
npm run enqueue --workspace=@apparel/export-worker
```

See the [worker README](apps/export-worker/README.md) for output paths and native AI/CDR template limitations.

## Checks

```powershell
npm run typecheck
node --test apps/api/test/order-domain.test.cjs apps/api/test/print-readiness.test.cjs
npm run build --workspace=@apparel/api
npm run build --workspace=@apparel/web
npm run build --workspace=@apparel/admin
```

## Stop local services

Stop the development processes with Ctrl+C. To stop the containers while retaining their data volumes, run

```powershell
docker compose -f infra/docker-compose.yml stop
```
