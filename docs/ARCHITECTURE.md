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
          Prisma 7 ORM (@prisma/adapter-pg + Neon PostgreSQL)
```

## 2. Directory Structure

- `src/app/` — App Router pages, global layout, design tokens CSS, PWA manifest (`manifest.ts`), `/offline` fallback, protected dashboard workspace (`/dashboard`, `/dashboard/crops`, `/dashboard/offers`, `/dashboard/selling`, `/dashboard/advisor`, `/dashboard/records`, `/dashboard/analytics`, `/dashboard/settings`), and REST Route Handlers (`/api/health`, `/api/auth/*`, `/api/dashboard`, `/api/crops/*`, `/api/offers/*`, `/api/selling/*`, `/api/advisor`, `/api/offline/bootstrap`, `/api/records`, `/api/profile`).
- `src/components/` — Reusable UI primitives (`ui/`), layout components, auth forms, shared offline provider (`OfflineWorkspaceProvider` + `useOfflineWorkspace`) and PWA install UI (`offline/`), and dashboard/Smart Selling/AI Advisor components (`dashboard/`).
- `src/lib/` — Browser- and server-safe shared modules: `finance/` (`selling-calculator.ts` decimal engine, `rule-based-advisor.ts` bilingual guidance), `offline/` (`indexeddb.ts` private IndexedDB store, `sync-engine.ts` conflict-safe sync queue), `selling-report.ts`, `format.ts`, `utils.ts`, and `design-tokens.ts`.
- `src/server/db/` — Lazy singleton Prisma 7 client (`prisma.ts`) using `@prisma/adapter-pg` and `pg.Pool` with zero build-time database connections and no mock database fallback so connection errors fail visibly via `/api/health` (`503 degraded`).
- `src/server/validation/` — Zod schemas for environment variables (PostgreSQL `DATABASE_URL` / optional `DIRECT_URL`, production `SESSION_SECRET` fail-fast, Vercel-aware proxy/origin defaults), authentication, crop profiles (`productionCostTotal` supported end-to-end), market offers, selling comparisons/simulations (`selling.ts`), advisor requests (`advisor.ts`), selling record queries, and profile settings.
- `src/server/auth/` — Password hashing (`bcryptjs`), HMAC-SHA256 database-backed session lifecycle (production fail-fast signing secret, `HttpOnly`, `SameSite=Lax`, `Secure` in production), server DAL (`getCurrentUser`, `requireCurrentUser`), Vercel-aware trusted-proxy CSRF & IP checks (`security.ts`), and email-plus-IP brute-force rate limiting (`rate-limit.ts`).
- `src/proxy.ts` — Next.js 16 optimistic route guard redirecting requests without a session cookie away from `/dashboard/:path*`.
- `src/server/finance/` — Deterministic selling calculation contracts and formulas.
- `src/server/ai/` — Optional server-side Gemini integration (`config.ts`, `prompts.ts`, `gemini.service.ts`, `advisor.service.ts`, `rule-based-advisor.service.ts`).
- `src/server/services/` — Server business logic orchestration (`health.service.ts`, `crop.service.ts`, `offer.service.ts`, `selling-engine.service.ts`, `selling-recommendation.service.ts`, `selling-analysis.service.ts`, `analysis.service.ts`, `dashboard.service.ts`, `profile.service.ts`) with strict user-ownership enforcement, case-insensitive PostgreSQL search filters, and `409 SYNC_CONFLICT` detection.
- `public/` — Brand SVG icon (`icon.svg`), compliant PWA PNG icons (`192x192`, `512x512`, `maskable`, `apple-touch-icon.png`), and static-only service worker (`sw.js`).
- `prisma/` & `prisma.config.ts` — Prisma 7 config, PostgreSQL schema (`schema.prisma`), PostgreSQL migrations (`prisma/migrations/`), and archived SQLite migration history (`prisma/sqlite-history/`).
- `tests/` — Vitest test suites powered by an isolated in-memory PostgreSQL TCP harness (`tests/helpers/pg-test-db.ts` via PGlite) covering validation, auth security, health, landing/routes, Phase 3 CRUD/IDOR, Phase 4 deterministic calculation & snapshots, and Phase 5 AI safety, bilingual rules & offline IndexedDB/sync.
- `docs/` — Architecture, Neon PostgreSQL & Vercel setup guide (`PRODUCTION-DATABASE-PLAN.md`), and phase-by-phase development status tracking.

## 3. Data Model (Through Phase 6)

- **User**: Farmer account with district/state context (`Bihar` default), credentials hash, phone, and language preference.
- **Session**: Server-managed session storing hashed tokens (`tokenHash`) and expiration timestamps.
- **CropProfile**: Crop batch details (`cropName`, `variety`, `quantityQuintals`, `productionSeason`, `harvestDate`, optional `productionCostTotal`, `notes`, `clientSyncId`, `updatedAt`).
- **MarketOffer**: Competing buyer/mandi offers linked to a `CropProfile`, capturing `buyerName`, `availableQuantity`, price per quintal, `offerDate`, itemized selling expenses (transport, commission, packaging, loading, storage, other), `dataSource` (`USER_ENTERED`, `VERIFIED_EXTERNAL`, `ILLUSTRATIVE_EXAMPLE`), `clientSyncId`, and `updatedAt`.
- **SellingAnalysis**: Persisted immutable deterministic comparison or What-If snapshot (`selectedQuantity`, `scenarioType`, `calculationVersion`, `recommendedOfferId`, `comparisonSnapshotJson`), recommended market, net earnings spread, optional estimated farming profit, duplicate-safe `(userId, clientSyncId)`, and nullable structured AI explanation metadata.
- **SavedReport**: Self-contained historical report snapshot model preserved for extended archival workflows.

## 4. Phase 4 & Phase 5 Shared Decimal Engine

- **Single Source of Truth (`src/lib/finance/selling-calculator.ts`)**: Uses `decimal.js` (`ROUND_HALF_UP` to 2 decimal places, `calculationVersion: 1.0.0`) so both server services and offline browser calculations match identically to the paisa.
- **Formulas**:
  - `Gross Revenue = Quantity × Offered Price Per Quintal`
  - `Total Selling Expenses = Transport + Commission + Packaging + Loading + Storage + Other`
  - `Net Selling Earnings Before Production Costs = Gross Revenue − Total Selling Expenses`
  - `Net Earnings Per Quintal = Net Selling Earnings / Quantity`
  - `Earnings Spread = Best Net Selling Earnings − Lowest Eligible Net Selling Earnings`
- **Non-Destructive Simulation & Immutable History**: What-If simulations compute original vs. adjusted deltas without touching `MarketOffer` or `CropProfile` rows. Explicit saves persist a complete self-contained JSON snapshot inside `SellingAnalysis.comparisonSnapshotJson`.

## 5. Phase 5 & Phase 6 AI Advisor & Offline-First Architecture

- **Keyless Rule-Based Selling Guidance (`rule-based-advisor.ts`)**: Runs deterministically in English (`en`) and Hindi (`hi`) without any API key or network connectivity, covering highest expense drivers, negative net earnings warnings, equal-earnings ties, stock ineligibility, and missing inputs.
- **Configurable Gemini AI Integration (`src/server/ai/`)**: Uses `@google/genai` strictly server-side with `getGeminiConfigurationStatus()` (`NOT_CONFIGURED | CONFIGURED | UNAVAILABLE | ERROR`), rejecting deprecated or non-text models and placeholder keys, wrapping untrusted notes/questions separately from verified numbers (`prompts.ts`), enforcing 15s timeouts and Zod response schemas (`gemini.service.ts`), and applying per-user rate limits (`advisor.service.ts`).
- **Offline Storage & Conflict-Safe Sync (`src/lib/offline/`, `OfflineWorkspaceProvider.tsx`, `public/sw.js`)**:
  - Service worker caches only public static assets, icons, manifest, and `/offline`, never caching `/api/*` or authenticated HTML in shared `CacheStorage`.
  - `OfflineWorkspaceProvider` coordinates a single `/api/offline/bootstrap` sync lifecycle across `DashboardShell`, `CropsManager`, `OffersManager`, `SmartSellingWorkspace`, and `AdvisorWorkspace`.
  - Private data (`crops`, `offers`, `analyses`, `drafts`, `syncQueue`) is isolated per `userId` in IndexedDB (`agriprofit-private`) and wiped completely on logout (`clearPrivateIndexedDb()`).
  - Sync uses `clientSyncId` idempotency on creates and `expectedUpdatedAt` optimistic concurrency checks on edits (`409 SYNC_CONFLICT` with `serverRecord` and explicit `KEEP_SERVER` / `OVERWRITE_SERVER` user resolution). Deletes and online Gemini explanations require internet connectivity.

## 6. Security & Integrity Principles

- All financial calculations are computed deterministically in TypeScript—never delegated to an LLM.
- `GEMINI_API_KEY`, `SESSION_SECRET`, and `DATABASE_URL` remain strictly server-side and never appear in client bundles, logs, or API responses.
- Production startup requires a persistent, non-placeholder `SESSION_SECRET` (>= 32 characters) and fails fast if absent.
- Every comparison, simulation, snapshot retrieval, advisor request, and offline sync call enforces authenticated user ownership and same-origin CSRF protection.
