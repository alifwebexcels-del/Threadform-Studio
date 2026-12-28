# 60-Day Solo Execution Plan

## 2D Vector Apparel Customization, Quotation & Manufacturing Platform

**Reference Spec:** `srs_apparel_customizer_v1.md` (v1.1)\
**Team Model:** 1 Senior Full-Stack Engineer + AI Pair Programming\
**Delivery Window:** Maximum 60 Calendar Days (4 × 14-Day Sprints + 4-Day Launch Window)\
**Target OS / Browsers:** macOS & Windows (last 2 versions of Chrome, Edge, Firefox, Safari)

---

## 1. Operating Principles (Solo Senior + AI)

1. **Vertical Slices Over Horizontal Layers:** Build each capability end-to-end (DB schema → API/service → UI → test) so staging remains deployable after every sprint.
2. **AI Guardrails:**
   * Keep `DECISIONS.md`, `SCHEMA.md`, and pricing/FX invariant tests in the repository.
   * Scope AI prompts to single modules, DTO contracts, or test suites—avoid whole-repo context dumps.
   * Require human review on all auth/MFA/RBAC logic, upload validation, canvas coordinate math, pricing/FX rounding, and export worker code.
3. **Scope Protection:** Lock **v1.0** deliverables first. Defer optional v2 items (Team Roster Generator, QC Photo Checklists, Saved Brand Kits, Sub-Admin Roles, Payment Gateway) unless ahead of schedule by Day 45.

---

## 2. Sprint-by-Sprint Execution Plan

### Sprint 1: Foundation, Auth, Storage & Export Spike (Days 1–14)

**Objective:** Establish infrastructure, security primitives, database schema, and prove the `.cdr`/`.ai`/PDF conversion worker early.

* **Deliverables:**
  * Monorepo/project scaffold (`Next.js` + `NestJS` + `PostgreSQL` + `Prisma` + `Redis`/`BullMQ` + `Docker`).
  * CI pipeline (typecheck, lint, unit tests), staging deployment, automated daily backups, and S3 retention/lifecycle rules (5-year order/asset retention; indefinite append-only audit logs).
  * Auth & governance: Argon2id/bcrypt password hashing, OAuth 2.0/OIDC SSO, HTTP-only `Secure` `SameSite` sessions, mandatory Admin MFA, RBAC guards, and soft user deactivation (retaining orders & audit logs).
  * **De-Risk Spike:** End-to-end worker prototype generating sample `.pdf`, `.ai`, and `.cdr` artifacts with Pantone Solid Coated / CMYK color mappings.
* **Exit Criteria:** Admin can sign in with MFA, create a garment template, view audit logs, and download a test export artifact.

### Sprint 2: 2D Vector Editor, Upload Guardrails & Pricing Engine (Days 15–28)

**Objective:** Deliver the customization studio, artwork safety checks, and a single backend source of truth for pricing.

* **Deliverables:**
  * 2D canvas editor supporting individual placement zones (Front Chest, Back, Left/Right Sleeve, Inside Neck Label), bleed/safe-zone boundaries, Undo/Redo, toggleable grid/ruler, and `cm`/`in` switching.
  * Print-method constraints (e.g., restricting gradients/colors for Embroidery vs. Sublimation vs. Screen Print).
  * Upload pipeline (`PNG`, `SVG`, `EPS`, `AI`, `CDR`, 10 MB cap, MIME/content validation) with automatic warnings for `<300 DPI` raster images and non-vector assets.
  * **My Designs** manual save and **Save As / Clone** for colorway variations.
  * Shared pricing engine: per-size base prices, add-ons, extra fees (digitizing/setup, rush, shipping, tax/VAT), per-item MOQ checks, manual FX rates (`USD`, `GBP`, `EUR`, `PKR`), and global/per-item bulk discount toggles.
* **Exit Criteria:** User can customize across zones, see live price/MOQ updates, receive upload warnings, and save/clone designs.

### Sprint 3: Quotations, Order State Machine & Tech Pack Exports (Days 29–42)

**Objective:** Complete submission, rejection/resubmission snapshots, PDF quotes, WhatsApp handoff, and manufacturing exports.

* **Deliverables:**
  * Multi-size submission flow and order lifecycle: `Pending` → `Awaiting Payment Confirmation` → `Proof Sent` → `Cutting` → `Printing/Stitching` → `Quality Check` → `Shipped` → `Completed` (plus `Rejected`).
  * Mandatory rejection reason; archiving prior rejected snapshots and recalculating prices from current rates on resubmission.
  * Downloadable PDF Quote/Invoice with admin-editable expiration duration.
  * Automated **Tech Pack / Spec Sheet PDF** (mockup preview, Pantone/CMYK codes, GSM, size-quantity matrix, placement coordinates), export retry queue with dead-letter alerts, and Admin `.csv` order export.
  * Email notifications + click-to-WhatsApp button pre-filled with `orderId` + manual payment/deposit recording + configurable abandoned-draft cleanup job.
* **Exit Criteria:** Full order-to-export loop works end-to-end in staging with retry handling and email/WhatsApp triggers.

### Sprint 4: Hardening, Cross-Browser QA & Observability (Days 43–56)

**Objective:** Close edge cases, harden security, verify backups, and pass the 8-target desktop browser matrix.

* **Deliverables:**
  * Automated tests covering pricing/FX rounding, bulk discount precedence (global vs. per-item), MOQ boundaries, RBAC, and upload abuse.
  * Security & WAF pass: CSRF/XSS/SQLi checks, rate limiting, Admin/Export IP allowlisting, and immutable audit log export verification.
  * Cross-browser QA on **macOS & Windows** across the **last 2 versions of Chrome, Edge, Firefox, and Safari**.
  * Observability dashboards (task completion time, conversion rate, error rate) and backup restore drill.
* **Exit Criteria:** Zero P0/P1 bugs, verified backup restore, and sign-off on all 8 OS/browser targets.

### Launch Window: UAT, Cutover & Handover (Days 57–60)

* **Days 57–58:** Client UAT (catalog/FX setup, multi-zone design, rejection/resubmission, Tech Pack + `.cdr`/`.ai` export, manual payment).
* **Day 59:** Apply UAT fixes, freeze release branch, run production migrations, seed initial templates & FX rates.
* **Day 60:** Production deploy, smoke tests (SSO, MFA, email, WhatsApp, exports), and admin runbook handover.

---

## 3. Critical Risks & Mitigations

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Native `.cdr`/`.ai` generation fidelity | High | Prove conversion worker in Sprint 1; pair exports with deterministic print-ready PDF/SVG templates. |
| Pricing/FX drift between UI, PDF & DB | High | Centralize calculation in one backend module; snapshot totals at submission and archive on rejection. |
| AI-induced regressions or security gaps | Medium | Enforce strict TypeScript/Zod contracts, server-side RBAC, and targeted unit/integration tests per PR/commit. |
| Canvas/CSS quirks in Safari or older builds | Medium | Test coordinates and SVG/font rendering on macOS/Windows targets by Day 48. |

---

## 4. Definition of Done (Release Gate)

* \[ \] All `REQ-*` items in `srs_apparel_customizer_v1.md` verified in staging.
* \[ \] Admin MFA, soft user deactivation, IP allowlisting, and indefinite audit logs confirmed.
* \[ \] Daily backup restore drill completed with zero data loss.
* \[ \] QA passed on last 2 versions of Chrome, Edge, Firefox, and Safari (macOS & Windows).
* \[ \] Client UAT sign-off recorded.