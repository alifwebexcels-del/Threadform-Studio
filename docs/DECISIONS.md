# Complete Sprint Workflow & Project Activities
**Project:** 2D Vector Apparel Customization, Quotation & Manufacturing Platform  
**Delivery Window:** 60 Days (4 Two-Week Sprints + 4-Day UAT & Launch Window)  
**Operating Model:** 1 Senior Full-Stack Engineer + AI (Vertical-Slice Execution)  

---

## 1. End-to-End Lifecycle Overview

Every sprint follows a repeatable vertical-slice loop so no layer drifts out of sync:

1. **Context & Spec Alignment:** Read `SRS_v1.md`, `DECISIONS.md`, and `SCHEMA.md`; confirm acceptance criteria for the slice.
2. **Database & Shared Contract:** Add SQL migrations and shared TypeScript/Zod pricing, validation, and status constants.
3. **API & Security Enforcement:** Implement endpoints with auth, RBAC, MFA (for admin routes), rate limits, and audit log emission.
4. **UI & Studio Integration:** Build React screens/canvas controls wired to the shared pricing and state contracts.
5. **Worker / Async Processing:** Wire background jobs (uploads, FX/quote PDFs, Tech Pack PDF, `.cdr`/`.ai`/`.pdf` conversion, retries).
6. **Verification & Checkpoint:** Run typecheck, unit/integration tests, cross-browser checks, and update `DECISIONS.md`.

---

## 2. Pre-Sprint / Day 0 Activities (Project Initialization)

* Lock `SRS_v1.md` and archive client approval notes.
* Create `DECISIONS.md` (auth rules, manual FX policy, WhatsApp deep-link format, export worker fallback) and `SCHEMA.md`.
* Provision cloud accounts, object storage bucket (5-year retention policy for orders/logos/exports), backup bucket (daily backups), transactional email sender, and OAuth/OIDC SSO credentials.
* Define environment variable templates (`.env.example`) and secret-rotation checklist.

---

## 3. Sprint 1: Foundation, Auth, Storage & Export Spike (Days 1–14)
**Objective:** Establish the monorepo, security/auth foundation, append-only audit logging, backup restore drill, and proof-of-concept vector conversion.

### Ordered Activities
1. **Monorepo & CI/CD Setup (Days 1–2)**
   * Scaffold `apps/web`, `apps/api`, `apps/export-worker`, `packages/shared`, and `infra/`.
   * Configure Docker Compose for local database, queue/Redis, and storage emulator.
   * Enable CI gates: TypeScript typecheck, linter, unit test runner, and branch protection.
2. **Database Schema & Migrations (Days 3–5)**
   * Author versioned migrations for `users`, `roles`, `templates`, `placement_zones`, `size_prices`, `addons`, `fx_rates`, `designs`, `orders`, `order_snapshots`, `quote_versions`, and append-only `audit_logs` (indefinite retention).
   * Seed baseline size charts, color-mode enums (`Pantone Solid Coated`, `CMYK`, `RGB`), and order status enums.
3. **Authentication, MFA & Soft Deactivation (Days 6–9)**
   * Implement Argon2id/bcrypt password hashing, HTTP-only `Secure` `SameSite` session handling, and OAuth/OIDC SSO login.
   * Enforce mandatory MFA for Admin accounts and RBAC middleware on all protected routes.
   * Build user profile editing and soft user deactivation (blocks login/submissions while preserving orders and logs).
4. **Vector Conversion Spike (Days 10–12)**
   * Build a minimal `export-worker` job accepting sample vector JSON/SVG + color metadata.
   * Verify generation path for `.pdf`, `.ai`, and `.cdr` artifacts (including server/desktop fallback rules).
5. **Backups, Staging Deploy & Restore Drill (Days 13–14)**
   * Schedule automated daily database and object-storage backups.
   * Execute a full restore test into an isolated environment and record recovery time.
   * Deploy Sprint 1 build to staging and verify smoke tests.

**Sprint 1 Exit Gate:** Admin logs in with MFA, creates a garment record, and downloads a test `.pdf`/`.ai`/`.cdr` output; restore drill succeeds.

---

## 4. Sprint 2: 2D Vector Studio, Uploads & Pricing Engine (Days 15–28)
**Objective:** Deliver the interactive customization studio, hardened logo uploads with DPI/vector warnings, and a single-source-of-truth pricing engine.

### Ordered Activities
1. **Shared Pricing, Discount & FX Module (Days 15–17)**
   * Implement deterministic calculation logic in `packages/shared/pricing/`: per-size base prices, add-ons, extra fees (embroidery setup/digitizing, rush fee, shipping estimate, tax/VAT), tiered bulk discounts, global + per-item discount disable toggles, and manual FX conversion (`USD`, `GBP`, `EUR`, `PKR`).
   * Write unit tests covering rounding and override precedence.
2. **Admin Catalog & Pricing Configuration (Days 18–20)**
   * Build CRUD APIs and Admin UI for apparel items, per-size base prices, add-ons, per-item MOQs, manual FX rates, discount toggles, and editable quote expiration days.
   * Add Catalog CSV import/export validation and preview.
3. **Hardened Upload Pipeline & Metadata Checks (Days 21–22)**
   * Enforce 10 MB file size cap, MIME/magic-byte verification, and malware/content checks for `PNG`, `SVG`, `EPS`, `AI`, and `CDR`.
   * Extract image metadata server-side to flag low-DPI raster uploads (e.g., `< 300 DPI`) and non-vector submissions.
4. **2D Vector Canvas Editor (Days 23–26)**
   * Implement placement zones (Front Chest, Back, Left Sleeve, Right Sleeve, Inside Neck Label) with bleed lines, print-safe zones, and max dimension clamping.
   * Add Undo/Redo stack, toggleable grid/ruler/background, and `cm` / `in` unit switching.
   * Enforce print-method constraints (e.g., disabling incompatible colors/gradients for Embroidery, Sublimation, or Screen Print).
5. **My Designs, Warnings & Cloning (Days 27–28)**
   * Wire explicit manual **Save** to **My Designs**, **Save As / Clone** for colorway variations, and smart gallery filtering.
   * Re-verify pricing parity between canvas previews and backend quote endpoints.

**Sprint 2 Exit Gate:** User customizes multi-zone apparel within safe bounds, sees DPI/vector warnings, saves/clones designs, and views accurate multi-currency pricing.

---

## 5. Sprint 3: Quotations, Order State Machine & Tech Pack Exports (Days 29–42)
**Objective:** Complete submission, rejection/resubmission snapshots, PDF quotes, WhatsApp handoff, email notifications, and manufacturing export bundles.

### Ordered Activities
1. **Order Submission & State Machine (Days 29–31)**
   * Build multi-size quantity submission enforcing per-item MOQ and generating unique `orderId` values.
   * Implement state transitions: `Pending` -> `Awaiting Payment Confirmation` -> `Proof Sent` -> `Cutting` -> `Printing/Stitching` -> `Quality Check` -> `Shipped` -> `Completed` (plus `Rejected`).
2. **Rejection & Resubmission Loop (Days 32–33)**
   * Require mandatory rejection reason on admin reject.
   * Archive prior rejected quote/design snapshot into `order_snapshots` and recalculate pricing from current gallery/add-on/FX rates upon resubmission.
3. **PDF Quotes & Automated Tech Pack PDF (Days 34–37)**
   * Build downloadable PDF Quote/Invoice generator honoring admin-editable expiration dates.
   * Build automated Tech Pack / Spec Sheet PDF containing mockup preview, Pantone/CMYK codes, GSM, size-quantity table, and placement coordinates.
4. **Export Queue, Retries & CSV Exports (Days 38–39)**
   * Connect `export-worker` queue with retry policies and dead-letter alerting for `.cdr`, `.ai`, `.pdf`, and Tech Pack bundles.
   * Implement Admin `.csv` order export with proper UTF-8 escaping.
5. **Manual Payments, Emails & WhatsApp Handoff (Days 40–42)**
   * Add Admin manual payment confirmation controls and audit log entries.
   * Wire transactional email notifications for submissions, approvals, rejections, status changes, and payment confirmations.
   * Add click-to-WhatsApp action pre-filled with `orderId` (no in-app chat thread).

**Sprint 3 Exit Gate:** Full staging loop passes: Submit -> Reject with reason -> Edit & resubmit (recalculated) -> Approve -> Manual payment confirm -> Download Tech Pack + `.cdr`/`.ai`/`.pdf` -> WhatsApp handoff.

---

## 6. Sprint 4: Hardening, QA, Observability & Cleanup (Days 43–56)
**Objective:** Freeze net-new features; validate security, retention rules, performance, and cross-browser compatibility.

### Ordered Activities
1. **Automated Test Expansion (Days 43–46)**
   * Add integration/API tests for auth, MFA, RBAC, MOQ edges, discount overrides, FX rounding, snapshot archiving, and upload rejections.
2. **Security & Audit Verification (Days 47–49)**
   * Test CSRF, XSS, SQLi, IDOR/authorization bypasses, and auth/upload rate limiting.
   * Confirm soft-deactivated users cannot authenticate or submit, and verify every admin mutation emits an immutable audit log entry.
3. **Cross-Browser & OS QA Matrix (Days 50–53)**
   * Execute end-to-end test scripts on **macOS and Windows** across the **last 2 versions of Chrome, Edge, Firefox, and Safari**.
   * Verify canvas rendering, Undo/Redo performance, upload warnings, and PDF/CSV downloads.
4. **Metrics, Retention & Cleanup Jobs (Days 54–56)**
   * Enable telemetry for task completion time, conversion rate, and application error rate.
   * Verify 5-year retention tags on orders/logos/exports and indefinite retention on audit logs.
   * Test configurable cleanup job for abandoned/unsubmitted draft designs (dry-run first, then staging run).

**Sprint 4 Exit Gate:** Zero P0/P1 defects, 100% browser-matrix pass, verified backup restore, and audit/retention checks signed off.

---

## 7. Launch & Handover Window (Days 57–60)

* **Days 57–58 (Client UAT):** Walk client through template setup, multi-zone design, rejection/resubmission, PDF quote, Tech Pack + `.cdr`/`.ai` export, and manual payment confirmation.
* **Day 59 (Release Freeze & Seed):** Apply UAT fixes, tag release candidate, run final migrations, and seed initial templates, size charts, and FX rates.
* **Day 60 (Go-Live & Smoke Tests):** Deploy to production; verify SSO, Admin MFA, email delivery, WhatsApp links, exports, and backup cron; deliver admin runbook and v2 backlog.

---

## 8. Post-Launch / v2 Backlog Activities (Deferred)
* Automated payment gateway integration & payment logs.
* Granular role-based sub-admin permissions (Sales/Quoter, Production Designer, Super Admin).
* Team Roster / Variable Data Generator, Layer Locking, Typography Outlining/Warping, Live Fit Guides.
* Sample-to-Bulk conversion, shareable proof links, quote revision diffing, manual deposit milestones.
* Pre-flight artwork validator, carton labels, QC photo checklists, saved brand kits, session management, feature flags.
