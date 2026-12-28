# 60-Day Sprint Workflow & Project Structure
**Project:** 2D Vector Apparel Customization & Quotation Platform  
**Team:** 1 Senior Full-Stack Engineer + AI  

---

## 1. Recommended Project Structure

A **monorepo** keeps shared pricing, validation, and status constants in one place so the React frontend, backend API, and vector export worker never drift out of sync.

```text
apparel-customizer/
├── docs/
│   ├── SRS_v1.md                  # Locked requirements
│   ├── DECISIONS.md               # Architecture choices (feeds AI context)
│   └── SCHEMA.md                  # DB table & status machine reference
├── packages/
│   └── shared/                    # Single source of truth (TypeScript)
│       ├── pricing/               # MOQ, bulk discounts, FX rounding, fees
│       ├── validation/            # Zod schemas (uploads, orders, auth)
│       └── constants/             # Order statuses, roles, color modes
├── apps/
│   ├── web/                       # React + Vite + Tailwind frontend
│   │   ├── src/
│   │   │   ├── app/               # Router, auth guard, layouts
│   │   │   ├── features/
│   │   │   │   ├── auth/          # Login, SSO callback, MFA challenge
│   │   │   │   ├── gallery/       # Apparel catalog, smart filters
│   │   │   │   ├── studio/        # 2D vector canvas, zones, rulers, DPI checks
│   │   │   │   ├── designs/       # My Designs, Save/Clone
│   │   │   │   ├── orders/        # Submission, WhatsApp link, status tracker
│   │   │   │   └── admin/         # Pricing, FX, MOQ, reviews, CSV/exports
│   │   │   └── components/        # Reusable UI primitives
│   │   └── package.json
│   ├── api/                       # Node.js / Express backend
│   │   ├── src/
│   │   │   ├── config/            # Env validation, DB pool, mail/SSO keys
│   │   │   ├── middleware/        # Auth, RBAC, MFA, rate-limit, audit logger
│   │   │   ├── modules/
│   │   │   │   ├── auth/          # Argon2id, OAuth/OIDC, session cookies
│   │   │   │   ├── users/         # Profile & soft deactivation
│   │   │   │   ├── catalog/       # Templates, zones, sizes, base/add-on prices
│   │   │   │   ├── uploads/       # MIME check, 10MB cap, storage signing
│   │   │   │   ├── designs/       # Vector JSON state & revision cloning
│   │   │   │   ├── orders/        # State machine, snapshots, MOQ checks
│   │   │   │   ├── quotes/        # PDF quote/invoice & FX calculation
│   │   │   │   └── exports/       # Export queue dispatcher, CSV generator
│   │   │   └── db/
│   │   │       ├── migrations/    # SQL migrations (versioned)
│   │   │       └── seeds/         # Default sizes, sample garment templates
│   │   └── package.json
│   └── export-worker/             # Isolated background worker
│       ├── src/
│       │   ├── jobs/              # .cdr/.ai/.pdf conversion & Tech Pack PDF
│       │   ├── templates/         # Vector & HTML-to-PDF spec sheet templates
│       │   └── queue/             # Retry logic & dead-letter error handling
│       └── package.json
└── infra/
    ├── docker-compose.yml         # Local DB, Redis/queue, storage, worker
    └── scripts/                   # Daily backup & abandoned draft cleanup
