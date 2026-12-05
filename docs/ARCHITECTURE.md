# AgriProfit AI — Architecture Overview

## 1. System Architecture

AgriProfit AI is built as a full-stack Next.js App Router application designed for low-bandwidth reliability, strict financial accuracy, and clear separation between deterministic calculations, persistent storage, and AI explanation.

```text
Browser / Mobile Client (React + Tailwind CSS + IndexedDB + Service Worker)
        │
        ▼
Next.js App Router (Pages, Server Components, Route Handlers)
        │
        ├── Validation Layer (src/server/validation) — Zod schemas & env validation
        ├── Auth Layer (src/server/auth) — Password hashing & HTTP-only cookie sessions
        ├── Finance Engine (src/server/finance) — Pure deterministic selling math
        ├── AI Explanation Layer (src/server/ai) — Server-only Gemini explanation
        └── Services & Data Layer (src/server/services + src/server/db)
                │
                ▼
         Prisma ORM 7.10.1 + better-sqlite3 adapter (SQLite)
```

## 2. Directory Structure

- `src/app/` — App Router pages, global layout, design tokens CSS, and REST Route Handlers (`/api/health`, with auth, crop, offer, analysis, and report endpoints in upcoming phases).
- `src/components/` — Reusable UI primitives (`ui/`) and feature components.
- `src/lib/` — Shared utilities (`cn()`), design token definitions (`design-tokens.ts`), and client-safe helpers.
- `src/server/db/` — Singleton Prisma Client (`prisma.ts`).
- `src/generated/prisma/` — Generated Prisma 7 client (ignored by Git; generated from `prisma/schema.prisma`).
- `src/server/validation/` — Zod schemas for environment variables and API payloads.
- `src/server/auth/` — Password hashing (`bcryptjs`), HMAC-SHA256 database-backed session lifecycle, server DAL (`getCurrentUser`, `requireCurrentUser`), CSRF origin check, and login rate limiting.
- `src/proxy.ts` — Next.js 16 optimistic route guard redirecting requests without a session cookie away from `/dashboard`.
- `src/server/finance/` — Deterministic selling calculation contracts and formulas.
- `src/server/ai/` — Server-side Gemini integration contracts.
- `src/server/services/` — Server business logic orchestration (`health.service.ts`).
- `prisma/` — Prisma schema (`schema.prisma`) and database migrations.
- `prisma.config.ts` — Prisma CLI schema, migrations, and environment-backed datasource configuration.
- `tests/` — Vitest test suites for validation, services, and API routes.
- `docs/` — Architecture and phase-by-phase development status tracking.

## 3. Data Model (Phase 1 Baseline)

- **User**: Farmer account with district/state context (`Bihar` default), credentials hash, and language preference.
- **Session**: Server-managed session storing hashed tokens (`tokenHash`) and expiration timestamps.
- **CropProfile**: Crop batch details (`cropName`, `quantityQuintals`, optional `productionCostTotal`, `clientSyncId` for idempotent offline sync).
- **MarketOffer**: Competing buyer/mandi offers linked to a `CropProfile`, capturing price per quintal, itemized selling expenses (transport, commission, packaging, loading, storage, other), and explicit `dataSource` (`USER_ENTERED`, `VERIFIED_EXTERNAL`, `ILLUSTRATIVE_EXAMPLE`).
- **SellingAnalysis**: Persisted deterministic comparison snapshot, recommended market, net earnings spread, optional estimated farming profit, and nullable structured AI explanation.
- **SavedReport**: Self-contained historical report snapshot for viewing and export.

## 4. Security & Integrity Principles

- All financial calculations are computed deterministically in TypeScript—never delegated to an LLM.
- `GEMINI_API_KEY`, `SESSION_SECRET`, and `DATABASE_URL` remain strictly server-side.
- Health and error responses omit stack traces, file paths, and environment secrets.
- Offline synchronization uses `(userId, clientSyncId)` uniqueness constraints to prevent duplicate records.
- SQLite migration testing is performed on a copy; user data and historical migration files are preserved.

## 5. Prisma 7 and SQLite Operations

The application uses Prisma ORM `7.10.1`, `@prisma/client` `7.10.1`, and `@prisma/adapter-better-sqlite3` `7.10.1` with `better-sqlite3` `12.11.1`. The Prisma 7 `prisma-client` generator writes to `src/generated/prisma/`; the generated output is not committed. The project is ESM (`"type": "module"`).

Prisma 7 reads datasource configuration from `prisma.config.ts`, rather than the schema. `DATABASE_URL="file:./dev.db"` is resolved relative to `prisma/schema.prisma` so it continues to use the established `prisma/dev.db` file. The runtime adapter uses the same resolver and `timestampFormat: "unixepoch-ms"` to preserve Prisma 6 SQLite DateTime storage. Database credentials remain server-side.

Run `npm run db:status` to inspect applied migrations, `npm run db:generate` to generate the client, `npm run db:migrate` for local development migrations, and `npm run db:deploy` to apply committed migrations. Before upgrades, stop the app and create and verify a timestamped backup outside the repository. Recovery requires preserving the current file, restoring only a verified backup, checking SQLite integrity, and confirming migration status. Do not reset a populated database or rewrite/delete historical migration directories.
