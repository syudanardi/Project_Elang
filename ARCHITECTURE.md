# Elang Store — System Architecture

E-commerce platform for an offline PVC store (pipes, doors, roof) with unified inventory across online sales and in-store transactions.

**Architecture decision:** **Next.js monolith** — customer site, admin dashboard, API routes, and server logic in a single codebase and deployment. No separate NestJS API for MVP or v1.

---

## 1. High-level overview

```mermaid
flowchart TB
    subgraph Client["Client layer"]
        WEB["Customer web app<br/>(Next.js)"]
        ADMIN["Admin dashboard<br/>(Next.js — same app)"]
    end

    subgraph Auth["Authentication"]
        GOOGLE["Google OAuth 2.0<br/>(customers)"]
        ADMIN_AUTH["Admin email + password"]
        SESSION["Session / JWT<br/>(httpOnly cookies)"]
    end

    subgraph Monolith["Next.js monolith (server)"]
        REST["API routes + Server Actions"]
        RBAC["Role middleware<br/>customer | admin | staff"]
        INV_SVC["Inventory service<br/>(single source of truth)"]
        LIB["lib/ — Prisma, Xendit, email<br/>(never sent to browser)"]
    end

    subgraph Data["Data layer"]
        PG[(PostgreSQL)]
        REDIS[(Redis<br/>cart, sessions, alerts cache)]
        S3["Object storage<br/>(product images)"]
    end

    subgraph External["External services"]
        XENDIT["Xendit<br/>VA + QRIS + webhooks"]
        EMAIL["Email provider<br/>(Resend / SMTP)"]
    end

    WEB --> GOOGLE
    WEB --> REST
    ADMIN --> ADMIN_AUTH
    ADMIN --> REST
    GOOGLE --> SESSION
    ADMIN_AUTH --> SESSION
    REST --> RBAC
    REST --> INV_SVC
    INV_SVC --> LIB
    LIB --> PG
    REST --> PG
    REST --> REDIS
    REST --> S3
    REST --> XENDIT
    REST --> EMAIL
    XENDIT -->|webhook| REST
```

---

## 2. Tech stack (monolith)

| Layer | Choice | Notes |
|-------|--------|-------|
| **App** | Next.js 15 (App Router) + TypeScript | Single deploy: store UI, admin UI, API routes, Server Actions |
| UI | Tailwind CSS + shadcn/ui | Catalogue, cart, POS-lite, dashboards |
| Backend | Next.js API routes + Server Actions + Server Components | Business logic in `lib/`; no separate API server |
| Database | PostgreSQL | Orders, users, inventory, analytics |
| ORM | Prisma | Server-only; never imported from `"use client"` code |
| Cache | Redis | Guest carts, session store, low-stock alert cache |
| Auth | Auth.js (NextAuth) | Google OAuth (customers); credentials (admin) |
| Payments | Xendit | Virtual Account (bank transfer), QRIS |
| Email | Resend or Nodemailer + SMTP | Order & payment notifications |
| Images | Cloudinary or S3-compatible storage | Product photos |
| Hosting | Vercel + Railway/Supabase | Low ops for small business |

A monolith does **not** expose backend source files to the public. The repo is one project for developers; at runtime Next.js runs server code on the server and sends only HTML, client JS, and API **responses** to the browser. See **§11 Security model (monolith)**.

---

## 3. User roles & access

| Role | Access |
|------|--------|
| **Customer** | Homepage, catalogue, cart, checkout, own order history (Google login) |
| **Admin** | Full admin: products, orders, offline sales, stock ops, analytics, settings |
| **Staff** (optional) | Offline sales + view stock; no product/pricing changes |

All `/admin/*` routes protected by middleware + RBAC.

---

## 4. Feature map

### 4.1 Customer-facing

| Feature | Route (example) | Description |
|---------|-----------------|-------------|
| Homepage | `/` | Hero, categories (Pipes, Doors, Roof), featured products, store info |
| Google login | `/login` | Auth.js Google provider; creates `User` with role `CUSTOMER` |
| Catalogue | `/catalogue`, `/catalogue/[slug]` | Browse/filter products; stock shown from live inventory |
| Cart | `/cart` | Add/update items; merge guest cart on login |
| Checkout | `/checkout` | Address, phone, payment method (VA or QRIS) |
| My orders | `/orders` | Order history and payment status |

### 4.2 Admin — commerce

| Feature | Route (example) | Description |
|---------|-----------------|-------------|
| Admin login | `/admin/login` | Email + password (bcrypt); separate from customer Google login |
| Product CRUD | `/admin/products` | SKU, price, images, category, **stock**, **lowStockThreshold** |
| Online orders | `/admin/orders` | View/manage online orders; status updates |
| Analytics | `/admin/analytics` | Search by user ID, name, or email; purchase history & aggregates |

### 4.3 Admin — inventory & offline sales

| Feature | Route (example) | Description |
|---------|-----------------|-------------|
| **Offline sales** | `/admin/offline-sales` | POS-lite: search product, qty, payment method, submit → stock − immediately |
| **Restock** | `/admin/inventory/restock` | Record inbound shipment; stock + with reason `RESTOCK` |
| **Stock adjustment** | `/admin/inventory/adjust` | Correct count (damage, count mismatch); requires reason |
| **Stock history** | `/admin/inventory/history` | Read-only ledger of all `StockMovement` rows |
| **Low stock alerts** | `/admin/dashboard` (widget) + `/admin/inventory/low-stock` | Products at or below threshold; badge on admin nav |

---

## 5. Inventory architecture

### 5.1 Single source of truth

One `Product.stock` field serves both online catalogue and in-store sales. All changes go through the **Inventory service** — never decrement stock directly from UI code.

```mermaid
flowchart LR
    subgraph Inbound["Stock increases"]
        RESTOCK["Admin restock"]
        ADJUST_UP["Adjustment (+)"]
        CANCEL["Order cancel / refund<br/>(restock items)"]
    end

    subgraph Outbound["Stock decreases"]
        ONLINE["Online order PAID<br/>(Xendit webhook)"]
        OFFLINE["Admin offline sale<br/>(immediate)"]
        ADJUST_DOWN["Adjustment (−)"]
    end

    INV_SVC["Inventory service"]
    STOCK[(Product.stock)]
    LEDGER[(StockMovement)]

    RESTOCK --> INV_SVC
    ADJUST_UP --> INV_SVC
    CANCEL --> INV_SVC
    ONLINE --> INV_SVC
    OFFLINE --> INV_SVC
    ADJUST_DOWN --> INV_SVC

    INV_SVC --> STOCK
    INV_SVC --> LEDGER
    INV_SVC --> ALERT["Low stock check"]
```

### 5.2 Stock change rules

| Event | When stock changes | Movement reason |
|-------|-------------------|-----------------|
| Offline sale submitted | Immediately on submit | `OFFLINE_SALE` |
| Online payment confirmed | Xendit webhook `PAID` | `ONLINE_SALE` |
| Online order cancelled (unpaid) | No change | — |
| Online order cancelled (paid) | Restock items | `CANCEL` |
| Admin restock | On submit | `RESTOCK` |
| Admin adjustment | On submit (± qty) | `ADJUSTMENT` |

**MVP rule:** Do not reserve stock on pending online checkout. Deduct only when payment is confirmed (offline = submit; online = webhook). This avoids locking stock on abandoned carts.

### 5.3 Offline sales flow

```mermaid
sequenceDiagram
    participant Staff as Admin / Staff
    participant UI as Offline Sales UI
    participant API as Inventory service
    participant DB as PostgreSQL

    Staff->>UI: Search product, set qty, payment method
    UI->>API: POST /admin/offline-sales
    API->>DB: BEGIN TRANSACTION
    API->>DB: Validate stock >= qty
    API->>DB: Create Order (channel=OFFLINE, status=COMPLETED)
    API->>DB: Create OrderItems (price snapshot)
    API->>DB: Decrement Product.stock
    API->>DB: Insert StockMovement rows
    API->>DB: COMMIT
    API->>API: Evaluate low stock thresholds
    API-->>UI: Success + receipt summary
    opt Customer email provided
        API->>Staff: Send receipt email
    end
```

**Offline sale UI (POS-lite):**

1. Search product by SKU or name (show current stock inline)
2. Add lines with quantity (block or warn if insufficient stock)
3. Optional customer link (existing user) or walk-in name/phone
4. Payment method: `CASH`, `TRANSFER`, `QRIS_MANUAL`
5. Submit → immediate stock deduction + optional email receipt

### 5.4 Restock & adjustment

**Restock** — inbound goods from supplier:

- Select product(s), quantity received, optional PO/reference note
- Creates `StockMovement` with positive `quantityChange` and reason `RESTOCK`

**Adjustment** — physical count correction:

- Select product, new quantity **or** delta (+/−), mandatory reason text
- Creates `StockMovement` with reason `ADJUSTMENT`
- Restricted to `ADMIN` role (not staff)

Both flows run inside a DB transaction and trigger low-stock re-evaluation.

---

## 6. Low stock alert system

### 6.1 Configuration

Each product has:

```text
Product
  stock              Int       — current quantity
  lowStockThreshold  Int       — alert when stock <= this value (default e.g. 5)
  lowStockAlertSent  Boolean   — optional: avoid duplicate emails (reset on restock above threshold)
```

Global setting (optional): `defaultLowStockThreshold` in admin settings — used when creating new products.

#### From the start vs Phase 7

| Concern | When | What |
|---------|------|------|
| **Data model** | Phase 1 (start) | Add `lowStockThreshold` on `Product` from day one — cheap, avoids a painful migration later |
| **Alert logic** | Phase 2 | Inventory service reads each product’s own threshold after every stock mutation |
| **Basic edit** | Phase 1 | Single numeric field on the product create/edit form |
| **Advanced threshold management** | Phase 7 | Dedicated UI to review and bulk-adjust thresholds per product (see §6.4) |

You do **not** need the full Phase 7 UI at launch. You **do** need the column on `Product` and a default value from Phase 1 so alerts work correctly as soon as Phase 2 goes live. A pipe that sells daily might need threshold `20`; a specialty door might need `2` — that difference is just data, not a separate feature flag.

### 6.2 Trigger points

After every inventory mutation (offline sale, online payment, restock, adjustment), the Inventory service:

1. Re-reads affected product(s) `stock` and `lowStockThreshold`
2. If `stock <= lowStockThreshold` → mark product as **low stock**
3. If `stock > lowStockThreshold` → clear low stock flag / reset alert-sent flag

```mermaid
flowchart TD
    MUT["Stock mutation<br/>(any channel)"]
    CHECK{"stock <= threshold?"}
    FLAG["Set isLowStock = true"]
    CLEAR["Clear isLowStock / reset alert flag"]
    DASH["Admin dashboard widget"]
    LIST["/admin/inventory/low-stock page"]
    EMAIL_OPT["Optional email to admin<br/>(once per dip)"]

    MUT --> CHECK
    CHECK -->|yes| FLAG
    CHECK -->|no| CLEAR
    FLAG --> DASH
    FLAG --> LIST
    FLAG --> EMAIL_OPT
```

### 6.3 Admin UI

| Surface | Behavior |
|---------|----------|
| **Dashboard widget** | Count of low-stock SKUs; top 5 critical items with current stock vs threshold |
| **Nav badge** | Red badge on "Inventory" when `count(lowStock) > 0` |
| **Low stock page** | Full list: SKU, name, category, current stock, threshold, last movement; quick links to Restock |
| **Product edit** (Phase 1) | Per-product threshold field on create/edit form |
| **Threshold manager** (Phase 7) | Dedicated page to scan and adjust thresholds across many products |

Optional v2: scheduled daily digest email summarizing all low-stock items.

### 6.4 Phase 7 — Per-product threshold management (advanced)

Phase 7 is **UX and workflow**, not new alert logic. The inventory service already uses `Product.lowStockThreshold` from Phase 2; Phase 7 makes it easier to tune thresholds at scale.

**Route:** `/admin/inventory/thresholds`

| Capability | Description |
|------------|-------------|
| **Product list with inline edit** | Table: SKU, name, category, current stock, threshold; edit threshold without opening full product form |
| **Bulk update** | Select multiple products → set threshold or apply delta (e.g. “set all selected to 10”) |
| **Category default** | Optional `Category.defaultLowStockThreshold`; new products inherit it; bulk “apply category default to all products in category” |
| **Filter & sort** | By category, low-stock status, threshold vs stock gap, best sellers (if analytics data exists) |
| **Preview** | Show which products would appear on the low-stock list if threshold changed (before save) |

**Not required for Phase 7:** ML-based suggestions, threshold change audit log, or email rules per product — add later if needed.

**Why defer UI to Phase 7:** Early on, you have fewer SKUs and can set thresholds on each product form. Once the catalogue grows, a dedicated manager saves time and reduces mistakes.

---

## 7. Payments (online)

| Method | Xendit product | Flow |
|--------|----------------|------|
| Bank transfer | Virtual Account (one-time VA) | Show account number, amount, expiry |
| QRIS | QR Codes API | Show QR image; confirm via webhook |

- Webhook: `POST /api/webhooks/xendit` — verify signature, idempotent processing
- On `PAID`: update order status, **deduct stock**, send confirmation email, run low-stock check
- Store `xenditPaymentId`, `paymentMethod`, `expiresAt` on `Payment` record

Offline in-store payments do **not** go through Xendit unless you add that later.

---

## 8. Email notifications

| Trigger | Recipient | Content |
|---------|-----------|---------|
| Online order created | Customer | Order summary + payment instructions (VA/QRIS) |
| Payment confirmed (webhook) | Customer | Payment receipt + order confirmation |
| Offline sale (optional) | Customer | Receipt if email provided |
| Low stock (optional) | Admin | SKU/name, current stock, threshold |

Use inline send for MVP; BullMQ + Redis queue when volume grows.

---

## 9. Analytics dashboard

Unified reporting because online and offline sales share the same `Order` table.

**Search:** user ID, name, or email

**Per customer:**

- All orders (online + offline) with channel badge
- Total spend, order count, average order value, last purchase date

**Store-wide (admin home / analytics):**

- Revenue by channel (online vs offline)
- Revenue by category (Pipes, Doors, Roof)
- Top products
- Daily / monthly sales trend
- Low stock summary

---

## 10. Data model

### 10.1 Core entities

```text
User
  id, email, name, googleId?, passwordHash?, role, phone, createdAt

Category
  id, name, slug, parentId?, defaultLowStockThreshold?   -- optional; Phase 7 UI, column safe to add in Phase 1

Product
  id, categoryId, sku, name, description, price, stock,
  lowStockThreshold, unit, images[], isActive, createdAt, updatedAt

Cart / CartItem
  userId?, sessionId?, productId, quantity

Order
  id, userId?, customerName?, customerPhone?,   -- walk-in fields for offline
  channel          ONLINE | OFFLINE
  status           PENDING_PAYMENT | PAID | PROCESSING | COMPLETED | CANCELLED
  subtotal, shippingFee, total
  shippingAddress?, notes?
  paymentMethod    XENDIT_VA | XENDIT_QRIS | CASH | TRANSFER | QRIS_MANUAL
  createdByAdminId?   -- who logged offline sale
  createdAt, updatedAt

OrderItem
  id, orderId, productId, quantity, unitPrice, productName   -- snapshot at sale time

Payment
  id, orderId, method, xenditId?, status, vaNumber?, qrString?, expiresAt?
  (online orders only)

StockMovement
  id, productId, quantityChange    -- negative = out, positive = in
  reason           ONLINE_SALE | OFFLINE_SALE | RESTOCK | ADJUSTMENT | CANCEL
  referenceType    ORDER | RESTOCK | ADJUSTMENT
  referenceId      -- orderId or admin action id
  note?            -- adjustment reason, PO number, etc.
  createdByAdminId?
  createdAt
```

### 10.2 Indexing

- `Product.sku` — unique
- `Order.userId`, `Order.channel`, `Order.createdAt`
- `StockMovement.productId`, `StockMovement.createdAt`
- `Product.stock` + `Product.lowStockThreshold` — for low-stock queries

---

## 11. Security model (monolith)

### 11.1 What runs where

One repository does not mean everything is public. Next.js separates **server** and **client** at build and runtime.

```mermaid
flowchart TB
    subgraph Public["Public — user browser"]
        HTML["HTML from Server Components"]
        CLIENT_JS["Client JS bundle<br/>(\"use client\" components only)"]
        STATIC["public/ assets"]
    end

    subgraph Private["Private — Node server only"]
        API["app/api/** route handlers"]
        SA["Server Actions (\"use server\")"]
        RSC["Server Components (render on server)"]
        LIB["lib/** — inventory, xendit, db, email"]
        PRISMA["Prisma + DATABASE_URL"]
        SECRETS["Secrets in process.env<br/>(no NEXT_PUBLIC_ prefix)"]
    end

    Public -->|HTTP only| API
    Public -->|HTTP only| SA
    API --> LIB
    SA --> LIB
    RSC --> LIB
```

| Code location | Downloaded as source? | Callable over HTTP? |
|---------------|----------------------|---------------------|
| `app/api/**`, Server Actions | No | Yes — endpoints are public URLs; auth protects sensitive ones |
| `lib/**`, Prisma, Xendit client | No | No — runs only on server |
| Server Components | No (HTML output only) | N/A |
| `"use client"` components + imports | Yes (minified JS bundle) | N/A |
| `public/**` | Yes (by design) | Yes |

Attackers can **call** your APIs and **read client JS** — the same as any web app. They cannot **download** `lib/inventory` or `.ts` server files from the repo.

### 11.2 Server / client boundaries

**Server-only (never import from `"use client"` files):**

- `lib/inventory/**` — stock mutations, low-stock checks
- `lib/xendit/**` — payment creation, webhook verification
- `lib/db/**` — Prisma client
- `lib/email/**`
- Any file using `DATABASE_URL`, `XENDIT_SECRET_KEY`, `AUTH_SECRET`

**Rules:**

1. Add `import "server-only"` at the top of sensitive `lib/` modules — build fails if a client component imports them.
2. Default to **Server Components** in `app/`; add `"use client"` only for interactivity (cart qty, forms, charts).
3. Never put secrets, price validation-only logic, or role checks **only** in client code — always re-validate on the server.
4. Admin and checkout mutations go through **Server Actions** or **`app/api/**`** that call `lib/` services — not direct Prisma from the browser.

```text
Browser  →  Server Action / API route  →  lib/inventory  →  Prisma  →  PostgreSQL
                ↑
         auth + RBAC here (always)
```

### 11.3 Environment variables & secrets

| Variable type | Prefix | Example | In client bundle? |
|---------------|--------|---------|-------------------|
| Secret | none | `DATABASE_URL`, `XENDIT_SECRET_KEY`, `AUTH_SECRET` | Never |
| Server-only config | none | `ADMIN_EMAILS`, webhook token | Never |
| Public config | `NEXT_PUBLIC_` | `NEXT_PUBLIC_SITE_URL` | Yes — only non-sensitive values |

- Store secrets in hosting env (Vercel/Railway), not in git.
- `.env.local` in `.gitignore`; provide `.env.example` with keys only, no real values.

### 11.4 Authentication & authorization

**Sessions**

- Auth.js with **httpOnly**, **Secure**, **SameSite** cookies in production.
- HTTPS everywhere.

**Separate login paths**

| Path | Provider | Role assigned |
|------|----------|---------------|
| `/login` | Google OAuth | `CUSTOMER` only — never promote to admin here |
| `/admin/login` | Credentials (email + password) or Google with allowlist | `ADMIN` or `STAFF` |

**Defense in depth (both required)**

1. **Middleware** — `middleware.ts` blocks unauthenticated or wrong-role access to `/admin/**`.
2. **Server-side on every mutation** — each Server Action and API route re-checks session + role before inventory, orders, or analytics.

Optional later: Google admin login with env allowlist (`ADMIN_EMAILS`) or domain restriction — still assign role only on `/admin/login`, never on customer login.

**Customer data isolation**

- Orders and analytics for customers scoped by `session.user.id` — users cannot pass another user’s ID and read their orders.

### 11.5 API, webhooks & payments

**Xendit webhook** (`POST /api/webhooks/xendit`)

- Verify webhook signature (or callback token) on every request.
- Handler must be **idempotent** — duplicate `PAID` events must not double-deduct stock or double-send email.
- Never mark an order paid based on client redirect or frontend callback alone.

**Public catalogue APIs**

- Read-only product/list endpoints may be public; do not leak internal fields (cost price, supplier notes, if added later).

**Rate limiting**

- Admin login, checkout creation, and webhook endpoints — limit abuse (e.g. Upstash Redis or middleware-based limits).

### 11.6 Business logic & data integrity

- **Stock** — all changes via Inventory service inside DB transactions; server validates `stock >= qty` at checkout and offline sale.
- **Pricing** — unit prices read from DB on server at order creation; snapshot on `OrderItem` — never trust cart prices from the client.
- **Audit** — `createdByAdminId` on offline sales, restocks, and adjustments.
- **Uploads** — product images: validate type/size; store in object storage, not arbitrary paths on disk.

### 11.7 Production hardening

- Generic error messages to clients; log details server-side only.
- Disable or restrict **client source maps** in production.
- Keep dependencies updated; run `npm audit` in CI.
- Security headers via `next.config` (e.g. `X-Frame-Options`, `X-Content-Type-Options`).
- CORS: same-origin for browser → API in monolith (no wide `*` on admin routes).

### 11.8 Security checklist

| # | Requirement |
|---|-------------|
| 1 | HTTPS + secure session cookies |
| 2 | `server-only` on `lib/db`, `lib/inventory`, `lib/xendit`, `lib/email` |
| 3 | No secrets in `NEXT_PUBLIC_*` or `"use client"` files |
| 4 | Middleware + server-side RBAC on all `/admin/**` and inventory mutations |
| 5 | Customer login never assigns `ADMIN` / `STAFF` |
| 6 | Xendit webhook signature verification + idempotent handler |
| 7 | Stock and price validated server-side; Inventory service for all stock changes |
| 8 | Rate limits on login, checkout, webhooks |
| 9 | Audit fields on admin inventory actions |
| 10 | Production: no stack traces in API responses; minimal client source maps |

---

## 12. Folder structure

```text
src/
  app/
    (store)/
      page.tsx                 # Homepage
      catalogue/
      cart/
      checkout/
      orders/
    admin/
      login/
      dashboard/               # Includes low-stock widget
      products/
      orders/
      offline-sales/           # POS-lite in-store sales
      inventory/
        restock/
        adjust/
        history/
        low-stock/
        thresholds/            # Phase 7 — bulk / inline threshold management
      analytics/
    api/
      auth/[...nextauth]/
      webhooks/xendit/
  components/
    store/
    admin/
  lib/
    inventory/                 # server-only — stock mutations, alerts
    xendit/                      # server-only — payments, webhook verify
    email/                       # server-only
    db/                          # server-only — Prisma client
  middleware.ts                # Auth + RBAC for /admin/**
  prisma/
    schema.prisma
```

All files under `lib/` that touch the database or secrets must include `import "server-only"`.

---

---

## 13. MVP phasing

| Phase | Scope |
|-------|--------|
| **Phase 1** | Schema, admin login, product CRUD, categories, `stock` + `lowStockThreshold` on Product, basic threshold field on product form |
| **Phase 2** | Inventory service, restock, adjustment, stock history, low-stock dashboard (uses per-product thresholds) |
| **Phase 3** | Offline sales page, unified orders, customer Google login, catalogue |
| **Phase 4** | Cart, checkout, Xendit VA + QRIS, webhooks, stock deduct on PAID |
| **Phase 5** | Email notifications (orders + optional low-stock alerts) |
| **Phase 6** | Analytics dashboard (customer search, channel reports) |
| **Phase 7** | Per-product threshold manager: inline/bulk edit, optional category defaults, filters (see §6.4) |

Phases 2–3 before 4 ensure stock logic is correct before online payments go live. Phase 7 can ship anytime after Phase 2 — even before online checkout — if the catalogue is large enough to warrant bulk threshold editing.

---

## 14. Future extensions (out of MVP)

- Split to standalone API (e.g. NestJS) only if needed: mobile app, heavy background jobs, or dedicated backend team — not required for security
- Barcode scanner for offline sales
- Multi-warehouse / store locations
- Staff shifts and cash drawer reconciliation
- Xendit for in-store QRIS (same as online)
- WhatsApp order notifications
- Customer loyalty / repeat buyer reports
