# Sprint 1 In-Depth Execution Plan (Days 1–14)
**Project:** 2D Vector Apparel Customization, Quotation & Manufacturing Platform  
**Starting State:** Project initialized  
**Mode:** 1 Senior Full-Stack Engineer + AI (Vertical Slices)  
**Sprint 1 Exit Gate:** Admin logs in with MFA, creates a garment record, downloads a test `.pdf`/`.ai`/`.cdr` export, and a staging backup restore drill passes.

---

## Phase 1: Monorepo Contracts & CI Baseline (Days 1–2)

### Task 1.1 — Standardize Workspace Boundaries
- [ ] Verify workspace layout (`apps/web`, `apps/api`, `apps/export-worker`, `packages/shared`, `infra/`).
- [ ] Add `docs/DECISIONS.md` (auth/cookie rules, manual FX policy, WhatsApp `orderId` format, export fallback).
- [ ] Add `docs/SCHEMA.md` (entity list, foreign keys, status enums).
- [ ] Create `.env.example` with required DB, queue, storage, SSO, MFA, and SMTP variables.

### Task 1.2 — Shared Constants & Validation Package
- [ ] Define role enums (`USER`, `ADMIN`, `SUPER_ADMIN_V2`), account statuses (`ACTIVE`, `DEACTIVATED`), and color modes (`PANTONE_SOLID_COATED`, `CMYK`, `RGB`).
- [ ] Define the 9-state order enum (`PENDING`, `AWAITING_PAYMENT_CONFIRMATION`, `PROOF_SENT`, `CUTTING`, `PRINTING_STITCHING`, `QUALITY_CHECK`, `SHIPPED`, `COMPLETED`, `REJECTED`).
- [ ] Add Zod schemas for auth payloads, template creation, and `orderId` formatting.

### Task 1.3 — Local Infra & CI Gates
- [ ] Configure `infra/docker-compose.yml` for PostgreSQL, Redis/queue, and S3-compatible object storage.
- [ ] Add startup env validation in `apps/api` and `apps/export-worker` so missing secrets fail fast.
- [ ] Wire CI to run TypeScript typecheck, lint, and unit tests on every push/PR.

---

## Phase 2: Database Schema, Seeds & Audit Foundation (Days 3–5)

### Task 2.1 — Identity & Access Tables
- [ ] Migration: `users` (`id`, `email`, `password_hash`, `sso_provider`, `sso_subject`, `status`, `mfa_enabled`, `mfa_secret_enc`, `created_at`, `deactivated_at`).
- [ ] Migration: `user_sessions` (`id`, `user_id`, `token_hash`, `expires_at`, `ip_address`, `user_agent`, `revoked_at`).

### Task 2.2 — Catalog, Pricing & Manual FX Tables
- [ ] Migration: `apparel_templates`, `placement_zones` (bleed/safe-zone bounds), `template_sizes` (base price per size + MOQ), `addons`, and `fx_rates` (`USD`, `GBP`, `EUR`, `PKR`, effective timestamp, updated_by).

### Task 2.3 — Designs, Orders & Immutable Audit Logs
- [ ] Migration: `designs` (vector JSON state, version, owner_id), `orders` (`order_id`, `status`, `manual_payment_confirmed`, `rejection_reason`), `order_snapshots` (archived rejection/quote states).
- [ ] Migration: `audit_logs` (append-only: `actor_id`, `action`, `entity_type`, `entity_id`, `before_json`, `after_json`, `created_at`).
- [ ] Add DB triggers or app-layer guards blocking `UPDATE`/`DELETE` on `audit_logs` to support indefinite retention.
- [ ] Seed baseline sizes, sample garment template, and initial manual FX rates.

---

## Phase 3: Authentication, MFA, RBAC & Soft Deactivation (Days 6–9)

### Task 3.1 — Password Auth & Session Security
- [ ] Implement Argon2id (or bcrypt) hashing and login/register/logout routes.
- [ ] Issue `HttpOnly`, `Secure`, `SameSite=Lax/Strict` session cookies; add brute-force rate limiting on `/auth/login`.

### Task 3.2 — OAuth 2.0 / OIDC SSO
- [ ] Implement SSO callback flow with state/nonce verification and account-linking rules.
- [ ] Block login immediately if `users.status === 'DEACTIVATED'`.

### Task 3.3 — Mandatory Admin MFA & RBAC
- [ ] Build TOTP enrollment + verification flow; gate all `/admin/*` endpoints behind `requireAuth` + `requireRole('ADMIN')` + `requireMfaVerified`.
- [ ] Add `auditLogMiddleware` to record admin mutations automatically.

### Task 3.4 — User Management & Minimal Auth UI
- [ ] API: list users, create user, and soft-deactivate user (without deleting orders or audit logs).
- [ ] UI: Login, SSO button, MFA challenge screen, and basic Admin Users table.

---

## Phase 4: Vector Conversion Spike & Storage Guardrails (Days 10–12)

### Task 4.1 — Storage Bucket & Retention Policy
- [ ] Configure private object storage bucket with signed upload/download URLs.
- [ ] Apply lifecycle/retention tags: 5-year retention target for orders/logos/exports; separate backup bucket for daily snapshots.

### Task 4.2 — End-to-End Export Spike
- [ ] Create a minimal queue job in `apps/export-worker` accepting a sample template ID + SVG/JSON layer payload.
- [ ] Generate test `.pdf` (with CMYK/Pantone swatch labels) and `.ai` / `.cdr` deliverables via your chosen server/desktop conversion pipeline.
- [ ] Record exact limitations (fonts, gradients, Pantone spot mapping) in `docs/DECISIONS.md` so Sprint 2/3 know what requires template fallback.

---

## Phase 5: Backups, Restore Drill & Staging Cutover (Days 13–14)

### Task 5.1 — Automated Daily Backups
- [ ] Add `infra/scripts/backup.sh` for PostgreSQL dumps + storage sync; schedule daily execution.

### Task 5.2 — Restore Drill (Non-Negotiable)
- [ ] Restore the latest backup into an isolated staging/local DB instance.
- [ ] Verify row counts, `audit_logs` integrity, and a test login; log restore duration.

### Task 5.3 — Sprint 1 Demo & Gate Check
- [ ] Smoke-test: Register user -> Admin MFA login -> Create 1 garment template -> Soft-deactivate test user -> Trigger test export -> Confirm audit log entries.
- [ ] Tag `sprint-1-exit` and carry any unfinished spike notes into Sprint 2.

---

## AI Prompting Checklist for Sprint 1
- **Feed only:** `docs/DECISIONS.md`, `docs/SCHEMA.md`, and the single file/migration you are editing.
- **Ask AI for:** SQL migrations, Zod schemas, test fixtures, and boilerplate handlers.
- **Verify yourself:** Session cookie flags, MFA bypass edge cases, soft-delete foreign keys, and export worker error handling.
