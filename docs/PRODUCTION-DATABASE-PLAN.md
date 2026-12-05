# AgriProfit AI — Production Database & Vercel Deployment Plan

## 1. Current Database Configuration (Prisma 7 + Neon PostgreSQL)

- **ORM & Adapter**: Prisma `7.10.1` (`prisma/schema.prisma`, `prisma.config.ts`) with `@prisma/adapter-pg` (`7.10.1`) and `pg` (`8.23.1`).
- **Provider**: PostgreSQL (`provider = "postgresql"`, Neon serverless PostgreSQL target).
- **Client Initialization (`src/server/db/prisma.ts`)**:
  - Uses lazy initialization (`Proxy` over cached `Pool` + `PrismaPg`) so importing `prisma` during `prisma generate`, `next build`, or static page shell collection never opens a database connection.
  - Uses a conservative pool size (`max: 3` on Vercel serverless functions, `10` in standard Node environments) and **no mock database fallback**. If `DATABASE_URL` is missing, malformed, or unreachable when a query runs, `/api/health` returns HTTP `503` (`status: "degraded"`, `database: "disconnected"`).
- **Active PostgreSQL Migration (`prisma/migrations`)**:
  - `20261205080000_postgresql_init`: Creates `User`, `Session`, `CropProfile`, `MarketOffer`, `SellingAnalysis`, and `SavedReport` tables, indexes, unique `(userId, clientSyncId)` constraints, and foreign keys.
- **Preserved SQLite History (`prisma/sqlite-history`)**:
  - All historical Phase 1–4 SQLite migrations (`20261205061359_init`, `20261205065324_phase3_crop_offer_fields`, `20261205070352_phase4_selling_analysis_fields`, and the original `sqlite` `migration_lock.toml`) are preserved unmodified in `prisma/sqlite-history/`. Any existing local `prisma/dev.db` file remains untouched and gitignored.

---

## 2. Exact Neon PostgreSQL Setup

1. Create a **Neon** project and database (e.g. `neondb` in your preferred region such as `ap-southeast-1` / Singapore for Bihar latency).
2. From the Neon Console (**Connect** dialog), copy both connection strings:
   - **Pooled connection string (`DATABASE_URL`)**: Uses the `-pooler` Neon hostname with `?sslmode=require` (used by `@prisma/adapter-pg` at runtime on Vercel).
   - **Direct / unpooled connection string (`DIRECT_URL`)**: Uses the direct Neon hostname without `-pooler` and `?sslmode=require` (used by `prisma.config.ts` for `npx prisma migrate deploy`).
3. Apply the PostgreSQL schema to your Neon database from a trusted terminal or CI step:
   ```bash
   DIRECT_URL="<your-neon-direct-url>" npx prisma migrate deploy
   DIRECT_URL="<your-neon-direct-url>" npx prisma migrate status
   ```

---

## 3. Exact Vercel Environment Variables & Build Settings

Configure the following variables in **Vercel Project Settings -> Environment Variables** (Production & Preview as appropriate):

| Variable | Required | Value / Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon **pooled** PostgreSQL URL (`postgresql://...pooler.../neondb?sslmode=require`) |
| `DIRECT_URL` | Recommended | Neon **direct** (unpooled) PostgreSQL URL for Prisma CLI migrations |
| `SESSION_SECRET` | Yes | >=32-character random secret (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `GEMINI_API_KEY` | No | Optional server-side Google Gemini API key (leave empty for keyless mode) |
| `GEMINI_MODEL` | No | Defaults to `gemini-4-hydrogen` |
| `APP_URL` | Recommended | Canonical HTTPS origin (e.g., `https://your-app.vercel.app`; falls back to `https://$VERCEL_URL` on Vercel) |
| `TRUST_PROXY` | Auto on Vercel | Automatically `true` when `VERCEL=1` unless explicitly overridden |
| `TRUSTED_PROXY_HOPS` | No | Defaults to `1` |

### Vercel Build & Migration Workflow

- **Install Command**: `npm install` (runs `postinstall`: `prisma generate` without opening a DB connection)
- **Build Command**: `npm run build` (`prisma generate && next build`)
- **Database Migration Step**: Run `npx prisma migrate deploy` against `DIRECT_URL` in CI/release workflow (or `npx prisma migrate deploy && npm run build` once `DIRECT_URL` / `DATABASE_URL` is populated in Vercel).

---

## 4. Migrating Existing SQLite Data (If Applicable)

If migrating existing records from a populated local `prisma/dev.db` into Neon PostgreSQL without losing user data:

1. Take a SQLite backup first (`cp prisma/dev.db backups/agriprofit-backup.db`).
2. Ensure Neon has all PostgreSQL migrations applied (`npx prisma migrate deploy`).
3. Copy rows per table in foreign-key dependency order (`User` -> `Session` -> `CropProfile` -> `MarketOffer` -> `SellingAnalysis` -> `SavedReport`) inside a PostgreSQL transaction, preserving `id`, `clientSyncId`, `createdAt`, `updatedAt`, and `comparisonSnapshotJson`.
4. Verify row counts and `/api/health` (`200 ok`) plus login continuity (`SESSION_SECRET` preserved).

---

## 5. Multi-Instance Scaling Note

- Auth rate limiting (`src/server/auth/rate-limit.ts`) currently uses per-process memory `Map` stores. When scaling across multiple Vercel serverless instances under high load, back `rate-limit.ts` with a shared Redis (e.g., Upstash) or PostgreSQL rate-limit counter so limits apply globally across warm lambdas.
