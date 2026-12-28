# Threadform Studio

A web-based 2D apparel customization and manufacturing quotation workspace. The monorepo includes an interactive design studio, an order API, and a sample vector export worker.

## Project structure

| Path | Purpose |
| --- | --- |
| `apps/web` | Next.js studio with placement zones, artwork editing, print settings, and manual saves |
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
Get-Content -Raw apps/api/src/db/seeds/001_sample_sizes_and_fx.sql | docker compose -f infra/docker-compose.yml exec -T postgres psql -U apparel -d apparel -v ON_ERROR_STOP=1
```

Set the database URL in the terminal that starts the API. `.env.example` contains the local defaults for reference.

```powershell
$env:DATABASE_URL = "postgresql://apparel:apparel@localhost:5432/apparel"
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
```

## Stop local services

Stop the development processes with Ctrl+C. To stop the containers while retaining their data volumes, run

```powershell
docker compose -f infra/docker-compose.yml stop
```
