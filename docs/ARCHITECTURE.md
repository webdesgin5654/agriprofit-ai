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
         Prisma ORM (SQLite locally, PostgreSQL in cloud production)
```

## 2. Directory Structure

- `src/app/` — App Router pages, global layout, design tokens CSS, and REST Route Handlers (`/api/health`, with auth, crop, offer, analysis, and report endpoints in upcoming phases).
- `src/components/` — Reusable UI primitives (`ui/`) and feature components.
- `src/lib/` — Shared utilities (`cn()`), design token definitions (`design-tokens.ts`), and client-safe helpers.
- `src/server/db/` — Singleton Prisma Client (`prisma.ts`).
- `src/server/validation/` — Zod schemas for environment variables and API payloads.
- `src/server/auth/` — Password hashing (`bcryptjs`), HMAC-SHA256 database-backed session lifecycle, server DAL (`getCurrentUser`, `requireCurrentUser`), CSRF origin check, and login rate limiting.
- `src/proxy.ts` — Next.js 16 optimistic route guard redirecting requests without a session cookie away from `/dashboard`.
- `src/server/finance/` — Deterministic selling calculation contracts and formulas.
- `src/server/ai/` — Server-side Gemini integration contracts.
- `src/server/services/` — Server business logic orchestration (`health.service.ts`).
- `prisma/` — Prisma schema (`schema.prisma`) and database migrations.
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
