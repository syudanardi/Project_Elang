# Elang Store

Next.js monolith for a PVC store (pipes, doors, roof) with unified online and in-store inventory.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full system design and MVP phasing.

## Stack

- Next.js 15 (App Router) + TypeScript
- Tailwind CSS 4
- PostgreSQL + Prisma
- Auth.js (NextAuth v5) — Google (customers), credentials (admin)
- Xendit, email — scaffold stubs for Phase 4–5

## Prerequisites

- Node.js 20+ and npm
- PostgreSQL database

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set at minimum:

   - `DATABASE_URL`
   - `AUTH_SECRET` (generate: `openssl rand -base64 32`)
   - `AUTH_URL` / `NEXT_PUBLIC_SITE_URL`

   Optional for customer Google login:

   - `AUTH_GOOGLE_ID`
   - `AUTH_GOOGLE_SECRET`

3. **Initialize database**

   ```bash
   npm run db:push
   npm run db:seed
   ```

4. **Run dev server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000)

## Start & stop the server

**Start (development):**

```powershell
npm run dev
```

Runs on [http://localhost:3000](http://localhost:3000).

**Stop:**

- If the server is running in the foreground of a terminal, press `Ctrl + C` in that terminal.
- If it's detached or the port is stuck (Windows / PowerShell), free port 3000 by killing whatever is listening on it:

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen |
  Select-Object -ExpandProperty OwningProcess -Unique |
  ForEach-Object { Stop-Process -Id $_ -Force }
```

**Production:**

```powershell
npm run build   # build once
npm run start   # serve the built app
```

> Note: `AUTH_URL` and `NEXT_PUBLIC_SITE_URL` in `.env` point to `http://localhost:3000`. If the dev server falls back to another port (e.g. 3001 because 3000 is busy), stop the leftover process above and restart so it uses 3000.

## Default admin (after seed)

- URL: `/admin/login`
- Email: value of `ADMIN_EMAIL` in `.env` (default `admin@elangstore.local`)
- Password: value of `ADMIN_PASSWORD` in `.env`

## Project structure

```text
src/
  app/
    (store)/          # Customer-facing pages
    admin/            # Admin dashboard
    api/              # Auth + Xendit webhook
  components/
  lib/
    auth/             # Auth.js (edge-safe middleware split)
    db/               # Prisma (server-only)
    inventory/        # Stock service (server-only)
    xendit/           # Payments stub (server-only)
    email/            # Notifications stub (server-only)
  middleware.ts       # RBAC for /admin, /checkout, /orders
prisma/
  schema.prisma       # Full data model
  seed.ts             # Categories, sample products, admin user
```

## MVP phases (from ARCHITECTURE.md)

| Phase | Focus |
|-------|--------|
| 1 | Admin login, product CRUD, categories, thresholds |
| 2 | Inventory service, restock, adjustment, low-stock |
| 3 | Offline sales, catalogue, Google customer login |
| 4 | Cart, checkout, Xendit |
| 5 | Email notifications |
| 6 | Analytics |
| 7 | Threshold manager (bulk edit) |

Current scaffold includes routes and placeholders for all phases; business logic stubs throw until each phase is implemented.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build (after `build`) |
| `npm run db:push` | Push Prisma schema to DB |
| `npm run db:migrate` | Create migration (production) |
| `npm run db:seed` | Seed categories, products, admin |
| `npm run db:studio` | Open Prisma Studio |
