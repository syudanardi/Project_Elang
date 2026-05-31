# Elang Store — System Architecture

E-commerce platform for an offline PVC store (pipes, doors, roof) with unified inventory across online sales and in-store transactions.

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

    subgraph API["Backend API"]
        REST["REST API / Next.js API routes"]
        RBAC["Role middleware<br/>customer | admin | staff"]
        INV_SVC["Inventory service<br/>(single source of truth)"]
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
    INV_SVC --> PG
    REST --> PG
    REST --> REDIS
    REST --> S3
    REST --> XENDIT
    REST --> EMAIL
    XENDIT -->|webhook| REST
```

---

## 2. Tech stack

| Layer | Choice | Notes |
|-------|--------|-------|
| Frontend | Next.js 15 (App Router) + TypeScript | Customer site + admin in one codebase |
| UI | Tailwind CSS + shadcn/ui | Catalogue, cart, POS-lite, dashboards |
| Backend | Next.js API routes (MVP) → NestJS (optional later) | Start simple; split if integrations grow |
| Database | PostgreSQL | Orders, users, inventory, analytics |
| ORM | Prisma | Migrations, type-safe queries |
| Cache | Redis | Guest carts, session store, low-stock alert cache |
| Auth | Auth.js (NextAuth) | Google OAuth (customers); credentials (admin) |
| Payments | Xendit | Virtual Account (bank transfer), QRIS |
| Email | Resend or Nodemailer + SMTP | Order & payment notifications |
| Images | Cloudinary or S3-compatible storage | Product photos |
| Hosting | Vercel + Railway/Supabase | Low ops for small business |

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

## 11. Security

- HTTPS; httpOnly secure cookies for sessions
- RBAC on all admin and inventory endpoints
- Xendit webhook signature verification; idempotent webhook handler
- Stock mutations only via Inventory service inside DB transactions
- Validate stock server-side at checkout and offline sale (never trust UI alone)
- Audit: `createdByAdminId` on offline sales, adjustments, and restocks
- Rate-limit admin login and webhook endpoints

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
    inventory/                 # Inventory service (stock mutations, alerts)
    xendit/
    email/
    db/
  prisma/
    schema.prisma
```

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

- Barcode scanner for offline sales
- Multi-warehouse / store locations
- Staff shifts and cash drawer reconciliation
- Xendit for in-store QRIS (same as online)
- WhatsApp order notifications
- Customer loyalty / repeat buyer reports
