# Software Requirements Specification (SRS)

## 2D Vector Apparel Customization, Quotation & Manufacturing Platform

**Version:** 1.1 (Final Approved Baseline + Technology Stack)\
**Date:** December 28, 2026\
**Prepared For:** Client / Manufacturing Stakeholder\
**Delivery Target:** Maximum 60 Calendar Days\
**Team Allocation:** 1 Lead Developer + 6 Junior Developers\
**Budget Model:** Unconstrained

---

## 1. Introduction & Document Purpose

### 1.1 Purpose

This Software Requirements Specification (SRS) defines the complete, testable, and finalized functional, non-functional, data, integration, security, operational, and technology-stack requirements for the **2D Vector Apparel Customization, Quotation & Manufacturing Platform**. It serves as the single source of truth for engineering, QA, and client acceptance.

### 1.2 Product Vision & Scope

The platform is a web-based B2B/B2C application enabling registered users to select pre-defined apparel templates, customize 2D vector designs across dedicated placement zones, validate print readiness, save/clone designs, and submit multi-size manufacturing requests for quotation, approval, and shop-floor tracking. Admins manage templates, pricing, manual exchange rates, discounts, users, order statuses, and export print-ready manufacturing packages (`.cdr`, `.ai`, `.pdf`, and automated Tech Pack PDFs).

### 1.3 Explicit Out-of-Scope (v1.0)

* Automated payment gateway / online checkout processing *(manual admin confirmation & milestone tracking are used in v1.0; gateway deferred to post-v1)*.
* SMS notifications *(email notifications + pre-filled click-to-WhatsApp deep links are used)*.
* In-app threaded order chat *(WhatsApp handoff is used)*.
* External ERP/CRM integrations and outbound webhooks.
* Native iOS, Android, or Desktop applications.
* Freeform per-user apparel pattern dimensioning *(all garments use admin-managed fixed size standards)*.

---

## 2. User Roles & Permissions

| Role ID | Role Name | Key Responsibilities & Permissions |
| :--- | :--- | :--- |
| **ROLE-01** | **User / Customer** | Register/authenticate (email/password or SSO); manage profile & Saved Brand Kits; browse/filter gallery; customize 2D vector designs; upload logos; use Team Roster Generator; save/clone designs; submit multi-size orders meeting MOQ; convert samples to bulk; share proof links; download PDF quotes/invoices; edit & resubmit rejected designs; track granular order statuses; launch click-to-WhatsApp links with `orderId`. |
| **ROLE-02** | **Admin / Manufacturer** | Full system management: manage apparel catalog (UI & CSV import/export), size charts, placement zones, print-method constraints, pricing, bulk discounts (global & per-item), manual FX rates, extra fees, quote expiration windows, and feature flags; approve/reject designs (with mandatory reason); manage granular shop-floor statuses with QC photos; record manual payments/deposits; export `.cdr`/`.ai`/`.pdf`, Tech Pack PDFs, carton labels, packing lists, and `.csv` orders; view, create, and deactivate users; inspect & export immutable audit logs; manage active sessions & IP allowlists. |
| **ROLE-03** | **Sub-Admin Roles** *(Architected for granular RBAC)* | System RBAC model shall natively support future or phased delegation into **Super Admin**, **Sales/Quoter** (quotes, FX, payments, customer ops), and **Production Designer** (artwork validation, `.cdr`/`.ai`/Tech Pack exports, QC photos, shop-floor statuses). |

---

## 3. Functional Requirements

### 3.1 Authentication, Profile & Governance

* **REQ-AUTH-01 (Registration & Login):** System shall support email/password registration and login alongside **OAuth 2.0 / OIDC SSO** authentication.
* **REQ-AUTH-02 (User Profile & Brand Kits):** Users shall edit profile details (e.g., username, contact info) and maintain **Saved Brand Kits** containing default logos, Pantone swatches, neck-label artwork, and preferred display currency.
* **REQ-AUTH-03 (Soft User Deactivation):** Removing a user in the Admin Panel shall deactivate the account (immediately blocking login and new submissions) while preserving all historical orders, designs, and audit logs.
* **REQ-AUTH-04 (Admin MFA & Session Management):** Mandatory MFA shall be enforced for all Admin accounts. Admins shall view active user/admin sessions, revoke tokens/sessions, and configure **IP allowlisting** for Admin and Export routes.

### 3.2 Apparel Gallery, Merchandising & Catalog Ops

* **REQ-CAT-01 (Admin Gallery Management):** Admins shall create, edit, and archive apparel templates with minimum base prices, **per-size base prices**, add-on pricing (color, style, fabric, fabric GSM, printing method, logo/sizing), and **per-item Minimum Order Quantity (MOQ)**.
* **REQ-CAT-02 (Smart Filtering & Facets):** Users shall filter the apparel gallery by garment silhouette, fabric GSM range, print-method compatibility, MOQ tier, and estimated lead time.
* **REQ-CAT-03 (Catalog CSV Import/Export):** Admins shall bulk-import and export apparel templates, size charts, and base/add-on price tables via validated `.csv` templates.

### 3.3 2D Vector Editor, Placement Zones & Studio Tools

* **REQ-EDIT-01 (Placement Zones & Print-Safe Boundaries):** Each template shall define explicit **print-safe zones, bleed lines, and maximum logo dimensions** (in mm or inches) preventing placement over seams or collars. Users shall select zones individually (e.g., Front Chest, Back, Left Sleeve, Right Sleeve, Inside Neck Label) with independent logos per zone.
* **REQ-EDIT-02 (Print-Method Constraints):** The editor shall enforce production rules per selected method (e.g., disabling incompatible gradients or excessive colors when *Embroidery* vs. *Sublimation* vs. *Screen Print* is selected).
* **REQ-EDIT-03 (Logo Uploads & Quality Warnings):** Users may upload logo assets in **PNG, SVG, EPS, AI, or CDR** up to **10 MB** per file. System shall automatically display warnings for low-DPI raster images (e.g., PNG below 300 DPI) or non-vector artwork.
* **REQ-EDIT-04 (Pre-Flight Artwork Validator):** Prior to submission, the system shall run automated pre-flight checks flagging hairline strokes, unembedded raster images, missing fonts, and bleed/safe-zone violations.
* **REQ-EDIT-05 (Color Systems):** Editor and exports shall support **Pantone Solid Coated**, **CMYK**, and **RGB preview**, plus extensible production-relevant color palettes.
* **REQ-EDIT-06 (Editor UX Controls):** Support **Undo/Redo history**, toggleable **background/grid/ruler**, metric/imperial unit switching (**cm vs. inches**), **Colorway & Layer Locking** (protecting seam guides/watermarks and one-click palette swapping across zones), and **Live Fit & Ghost Guides** (size-chart overlays comparing S/M/L/XL deltas and snap-to-center alignment).
* **REQ-EDIT-07 (Typography & Outlining):** Custom font picker supporting letter/line spacing, arc/curve warping, and automated **text-to-outline conversion** prior to export.
* **REQ-EDIT-08 (Team Roster / Variable Data Generator):** Users shall enter rows or upload a CSV of `Name / Number / Size` to automatically generate individualized jersey backs or team packs without manually cloning each shirt.
* **REQ-EDIT-09 (Manual Save & Clone):** Changes require an explicit manual save action to persist under **My Designs**. Users may **Save As / Clone** any saved design to rapidly create colorway or variant copies.

### 3.4 Quotation, Pricing, Discounts & Multi-Currency

* **REQ-PRICE-01 (Dynamic Pricing Engine):** Prices shall update dynamically from the selected size base price, customization add-ons, and zone/printing selections.
* **REQ-PRICE-02 (Bulk/Tiered Discounts & Toggles):** System shall calculate automatic volume-based bulk discounts. Admins shall have panel controls to **enable/disable bulk discounts globally (all items) as well as individually per item**.
* **REQ-PRICE-03 (Optional Extra Fees):** Quotes shall support optional line-item fees including embroidery setup/digitizing fee, rush fee, shipping estimate, and tax/VAT.
* **REQ-PRICE-04 (Manual Multi-Currency):** System shall support **USD (\$), GBP (£), EUR (€), and PKR**. Exchange rates are configured **manually by admins** inside the Admin Panel (no live FX API dependency).
* **REQ-PRICE-05 (Downloadable PDF Quotes / Invoices):** Users and admins shall download formatted PDF quotes/invoices displaying a quote expiration date driven by an **admin-editable duration** (e.g., 7, 14, or 30 days).
* **REQ-PRICE-06 (Quote Revision Diffing):** When quotes or designs undergo revision, admins and users shall view a **side-by-side comparison** highlighting changed sizes, quantities, add-ons, fees, or FX rates.

### 3.5 Submission, Approval, Sample-to-Bulk & Shop-Floor Lifecycle

* **REQ-ORD-01 (Multi-Size Submission & MOQ):** Users shall specify quantities across multiple sizes on submission (e.g., `S: 10, M: 25, L: 15`), enforcing the item's minimum order quantity (MOQ).
* **REQ-ORD-02 (Approval, Mandatory Rejection Reason & Resubmission):** Admins may approve or reject any submission. **Rejection requires a mandatory text reason.** Rejected designs remain editable by the user; upon resubmission, the system shall **archive the prior rejected snapshot/quote** and **recalculate pricing from current gallery/add-on rates**.
* **REQ-ORD-03 (Sample-to-Bulk Conversion):** Users may place a single-unit/sample order request and convert an approved sample ID into a bulk production quote in one click.
* **REQ-ORD-04 (Client Shareable Proof Links):** Users and admins may generate read-only, time-expiring proof links allowing external stakeholders/brand directors to view and sign off on designs without account credentials.
* **REQ-ORD-05 (Granular Shop-Floor Status Tracking):** Orders shall transition through configurable statuses:\
  `Pending` → `Awaiting Payment Confirmation` → `Proof Sent` → `Cutting` → `Printing/Stitching` → `Quality Check` → `Shipped` → `Completed` *(plus `Rejected`)*.
* **REQ-ORD-06 (QC Photo Checklist per Stage):** Admins may require/attach verification photos at **Cutting**, **Printing/Stitching**, and **Quality Check** stages before advancing an order to the next status.
* **REQ-ORD-07 (Manual Payment & Milestone Tracking):** Admins shall record manual payment confirmations including **partial deposit / milestone payments** (e.g., 50% advance, 50% prior to dispatch).

### 3.6 Exports, Tech Packs, Logistics & Notifications

* **REQ-EXP-01 (Vector Manufacturing Exports):** Admins shall export approved/submitted designs in **`.cdr`, `.ai`, and `.pdf`** formats via a server/desktop conversion pipeline (generating print-ready PDF/SVG alongside template-based `.cdr`/`.ai` packaging).
* **REQ-EXP-02 (Automated Tech Pack / Spec Sheet PDF):** Each exported production package shall include an automated Tech Pack PDF containing mockup previews, Pantone/CMYK color codes, fabric weight (GSM), size-quantity matrix, and exact placement coordinates.
* **REQ-EXP-03 (Export Queue Retry & Alerts):** Failed `.cdr`/`.ai`/PDF conversion jobs shall automatically enter a **retry queue** with dead-letter alerts surfaced to admins.
* **REQ-EXP-04 (Batch Packing List & Carton Labels):** System shall generate printable **packing lists and carton stickers** displaying SKU, size breakdown, gross/net weight, and `orderId`.
* **REQ-EXP-05 (CSV Order Export):** Admins shall export filtered order records as `.csv`.
* **REQ-NOTIF-01 (Email Notifications & WhatsApp Handoff):** System shall dispatch **email notifications** for key workflow events (submission, approval/rejection, status transitions, payment confirmation). Orders shall include a **click-to-WhatsApp button/link** pre-filled with the unique `orderId` (using `wa.me` deep-link format).

---

## 4. Data, Retention, Backups & Integrations

### 4.1 Core Data Entities

* **Users & Sessions:** Credentials/SSO IDs, MFA secrets, active/deactivated status, Brand Kits, active session records.
* **Catalog & Pricing:** Apparel templates, size charts, placement zones, print-method constraints, per-size base prices, add-ons, MOQs, bulk discount rules (global & per-item), manual FX rate table.
* **Designs & Revisions:** Structured vector state (SVG/JSON layers), uploaded logo assets, team roster CSV records, font-outline state, saved/cloned lineage.
* **Orders, Quotes & Production:** Unique `orderId`, size-quantity breakdown, sample-to-bulk links, archived rejected snapshots, quote revision diffs, extra fees, PDF quote metadata, manual payment/deposit milestones, granular status history, QC stage photos, rejection reasons, shareable proof tokens.
* **Audit & Activity Logs:** Append-only log of logins, role changes, catalog/FX edits, approvals/rejections, exports, and admin actions.

### 4.2 Retention & Backup Policies

* **Audit Logs:** Retained **indefinitely** (append-only storage with signed CSV/JSON export snapshots).
* **Order Records, Uploaded Logos & Exported Manufacturing Files:** Retained for **5 years**.
* **Automated Daily Backups:** Scheduled daily snapshots of database and object storage.
* **Storage Cleanup Policy:** Admin-configurable automated cleanup rule for abandoned/unsubmitted draft designs.

### 4.3 External Integrations

* **OAuth 2.0 / OIDC Identity Provider** (SSO login).
* **Transactional Email Service** (workflow notifications).
* **Server / Desktop Vector Export Pipeline** (`.cdr`, `.ai`, `.pdf`, font outlining, Pantone/CMYK conversion with retry queue).
* **WhatsApp Deep-Link Integration** (`https://wa.me/...` pre-filled with `orderId`).

---

## 5. Non-Functional Requirements, Security & Operational Controls

### 5.1 Platform & Browser Compatibility Matrix

* **Operating Systems:** macOS and Windows.
* **Supported Browsers:** Last 2 major versions of **Google Chrome, Microsoft Edge, Mozilla Firefox, and Apple Safari**.

### 5.2 Security Baseline

* **Authentication & Passwords:** Argon2id or bcrypt password hashing; OAuth 2.0 / OIDC for SSO; HTTP-only, `Secure`, `SameSite` cookies (or short-lived JWT with refresh rotation); mandatory MFA for Admins.
* **Application Hardening:** Role-Based Access Control (RBAC), TLS 1.2+ in transit, CSRF/XSS/SQLi protections, rate-limiting on authentication and upload endpoints, and strict MIME/content validation on all 10 MB uploads (PNG/SVG/EPS/AI/CDR).
* **Governance:** Immutable/exportable audit logs (CSV/JSON snapshots), Admin/Export IP allowlisting, and **Feature Flags** to safely toggle editor tools, bulk discounts, or export formats without redeploying.

### 5.3 Reliability, Maintainability & Metrics

* Modular architecture designed to start at small scale and scale horizontally.
* Built-in observability tracking **task completion time**, **conversion/submission rate**, and **application error rate**.

---

## 6. Constraints, Resourcing & Acceptance Criteria

* **Timeline:** Maximum **60 calendar days** from kickoff to production launch.
* **Team:** 1 Lead Developer (architecture, security, vector pipeline, code-review gates) + 6 Junior Developers (parallelized feature tracks).
* **Budget:** Unconstrained (enabling licensed/cloud conversion tooling and managed infrastructure where needed to protect the 60-day schedule).
* **High-Level Acceptance Criteria:**
  1. End-to-end flow passes on all 8 OS/browser combinations (last 2 versions of Chrome, Edge, Firefox, Safari on macOS/Windows).
  2. Sample & bulk orders enforce MOQ, print-safe zones, print-method constraints, pre-flight warnings, and bulk discount toggles.
  3. Rejecting an order requires a reason; resubmitting archives the prior snapshot and recalculates pricing at current rates.
  4. Manual FX switching accurately renders PDF quotes across USD, GBP, EUR, and PKR with editable expiry dates.
  5. Export pipeline produces valid `.cdr`, `.ai`, `.pdf`, automated Tech Pack PDFs, carton labels, and packing lists with retry handling.
  6. Admin MFA, soft user deactivation, daily backups, indefinite immutable audit logs, and 5-year order retention are verified in staging before sign-off.

---

## 7. Recommended Technology Stack & Architecture

This stack is selected specifically for **speed**, **enterprise-grade security**, **long-term maintainability**, **high reliability**, and **rapid parallel development** by 1 Lead Developer + 6 Junior Developers within 60 days using a unified TypeScript codebase.

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (App Router) + React + TypeScript** | Industry-standard, fast SSR/CSR hybrid, strong ecosystem, and type safety that prevents bugs across 6 junior developers. |
| **UI & Styling** | **Tailwind CSS + shadcn/ui (Radix UI)** | Accessible, consistent component primitives that accelerate building the Gallery, Admin Panel, and Order Tracking dashboards. |
| **2D Vector Canvas Editor** | **Fabric.js** *(or Konva.js)* + **opentype.js** | Mature 2D object model supporting SVG import/export, layer locking, snap-to-grid/guides, undo/redo stacks, placement clipping masks, and text-to-outline conversion. |
| **Backend API** | **NestJS (Node.js + TypeScript)** | Opinionated modular architecture (Controllers/Services/Guards) ideal for scaling a team cleanly, enforcing RBAC, and sharing TypeScript types/DTOs with the frontend. |
| **Primary Database & ORM** | **PostgreSQL 16 + Prisma ORM** | Rock-solid ACID compliance for orders, quotes, manual FX rates, and audit logs; Prisma provides type-safe migrations and prevents SQL injection by default. |
| **Caching, Queues & Jobs** | **Redis + BullMQ** | Reliable background job processing for `.cdr`/`.ai`/`.pdf` exports, Tech Pack generation, CSV imports, and automatic dead-letter retries. |
| **Vector Export Pipeline** | **Inkscape CLI + Ghostscript + LibreOffice/Corel/Adobe Worker** *(Dockerized worker service)* | Converts SVG/JSON layer state to print-ready PDF/EPS/CMYK vectors, outlines fonts, and interfaces with licensed desktop/server `.cdr` and `.ai` template pipelines. |
| **PDF Generation** | **Playwright (Headless Chromium) or Puppeteer** | Pixel-accurate HTML/CSS rendering for downloadable PDF Quotes/Invoices, automated Tech Pack Spec Sheets, packing lists, and printable carton stickers. |
| **Object Storage & CDN** | **AWS S3** *(with Object Lock for audit exports & lifecycle rules for 5-year retention)* | Encrypted at rest (AES-256), pre-signed URLs for secure 10 MB logo uploads, automated versioning, and zero server-disk bottlenecks. |
| **Auth, SSO & MFA** | **Auth.js / Keycloak or Auth0 (OIDC + OAuth 2.0 + TOTP MFA)** | Battle-tested authentication with Argon2id hashing, mandatory Admin MFA, HTTP-only secure sessions, and session revocation out of the box. |
| **Email Service** | **Resend or Amazon SES** | High-deliverability transactional email delivery with DKIM/SPF verification and retry handling. |
| **Edge Security & WAF** | **Cloudflare WAF + Rate Limiting + IP Allowlisting** | DDoS protection, TLS 1.3 edge termination, upload rate limiting, and zero-trust IP allowlisting for Admin/Export routes. |
| **CI/CD, Containers & Cloud** | **Docker + GitHub Actions + AWS ECS (Fargate) / RDS** | Reproducible environments, automated PR type/lint/test gates, zero-downtime rolling deploys, and automated daily RDS snapshots. |
| **Observability & Error Tracking** | **Sentry + OpenTelemetry + Grafana / CloudWatch** | Real-time error rate monitoring, performance tracing (task completion times), and dead-letter queue alerting. |

---

## 8. Sign-Off

| Role | Name | Signature | Date |
| :--- | :--- | :--- | :--- |
| **Client / Product Owner** | \_____________________\_ | \_____________________\_ | \___\_ / \___\_ / 2026 |
| **Lead Developer** | \_____________________\_ | \_____________________\_ | \___\_ / \___\_ / 2026 |