# AgriProfit AI — Development Status

Last updated: Phase 7 Vercel & Neon PostgreSQL Migration

## Phase Progress

| Phase | Scope | Status |
| --- | --- | --- |
| Phase 1 | Foundation and project setup | Complete |
| Phase 2 | Landing page and authentication | Complete |
| Phase 3 | Dashboard and database integration | Complete |
| Phase 4 | Selling engine and market comparison | Complete |
| Phase 5 | Gemini AI and offline functionality | Complete |
| Phase 6 | Production readiness, security, and testing | Complete |
| Phase 7 | Vercel + Neon PostgreSQL migration & build readiness | Code Complete (Live Vercel/Neon Env Pending) |
| Phase 8 | Final submission preparation | Pending |

## Phase 2 Deliverables

- Public AgriTech SaaS landing page (`/`) with responsive header (`SiteHeader`), footer (`SiteFooter`), all 9 required sections, and informational `/privacy`, `/terms`, `/contact` pages.
- Split-screen Sign Up (`/register`) and Sign In (`/login`) pages with Zod validation, password policy checks, accessible form errors, password visibility toggles, and loading states.
- Server-side authentication architecture: `bcryptjs` password hashing (`src/server/auth/password.ts`), HMAC-SHA256 database-backed sessions (`src/server/auth/session.ts`), CSRF origin verification (`src/server/auth/security.ts`), and sliding-window login rate limiting (`src/server/auth/rate-limit.ts`).
- Authentication API routes (`/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) and Next.js 16 route guard (`src/proxy.ts`) paired with authoritative server verification (`src/server/auth/dal.ts`).

## Phase 3 Deliverables

- **Additive Prisma Migration (`20261205065324_phase3_crop_offer_fields`)**: Extended `CropProfile` (`productionSeason`, `harvestDate`) and `MarketOffer` (`buyerName`, `availableQuantity`, `offerDate`) while preserving all Phase 1/2 models and data.
- **Responsive Dashboard Shell (`DashboardShell`)**: Desktop sidebar (`Overview`, `My Crops`, `Market Offers`, `Smart Selling`, `Selling Records`, `Analytics`, `Settings`), mobile drawer navigation, sticky header with breadcrumbs and profile/logout controls, plus loading skeletons.
- **Database-Derived Overview (`/dashboard`) & Analytics (`/dashboard/analytics`)**: Live KPI cards, recent crop/offer/analysis lists, Recharts charts driven strictly by saved database records, and informative empty states.
- **Crop Profile CRUD (`/dashboard/crops`, `/api/crops`, `/api/crops/[id]`)**: Full add, view, edit, delete with confirmation, Zod validation, search, season/date filters, pagination, and user ownership enforcement.
- **Market Offer CRUD (`/dashboard/offers`, `/api/offers`, `/api/offers/[id]`)**: Full create, view, update, delete with confirmation, itemized selling expenses, explicit `USER_ENTERED` labeling, crop/market/date filters, price/date sorting, pagination, and crop-ownership IDOR verification.
- **Selling Records (`/dashboard/records`, `/api/records`)**: Paginated, filterable viewer of saved `SellingAnalysis` records without fabricated history.
- **Account Settings (`/dashboard/settings`, `/api/profile`)**: Real database-backed profile updates (name, phone, Bihar district, state, preferred language).
- **Automated Verification (`tests/phase3-dashboard-crud.test.ts`)**: End-to-end Vitest integration tests for auth protection, CRUD, IDOR isolation, validation, search/filter/sort, dashboard metrics, and empty states.

## Phase 4 Deliverables

- **Additive Prisma Migration (`20261205070352_phase4_selling_analysis_fields`)**: Added `selectedQuantity`, `scenarioType`, and `calculationVersion` on `SellingAnalysis` while preserving existing columns and duplicate-safe `(userId, clientSyncId)` constraints.
- **Deterministic Decimal Calculation Engine (`selling-engine.service.ts`)**: Uses `Prisma.Decimal` with `ROUND_HALF_UP` to 2 decimal places (`calculationVersion: 1.0.0`), calculating gross revenue, 6-category expenses, net selling earnings before production costs, net earnings per quintal, stock eligibility, tie detection, and all-negative earnings detection.
- **Explainable Recommendation Engine (`selling-recommendation.service.ts`)**: Produces transparent plain-English ranking reasons, INR advantage comparisons, tie guidance, honest negative-earnings warnings, and non-guarantee disclaimers.
- **Comparison, Simulation & Persistence Services & APIs**: `POST /api/selling/compare`, `POST /api/selling/simulate`, `GET/POST /api/selling/analyses`, `GET/DELETE /api/selling/analyses/[id]` with Zod validation (`src/server/validation/selling.ts`), authentication, CSRF origin checks, IDOR ownership checks, and `clientSyncId` duplicate prevention.
- **Smart Selling Workspace (`/dashboard/selling`)**: Complete interactive comparison workflow, itemized expense breakdown, Recharts visualizations (`SellingCharts.tsx`), non-destructive What-If simulator, standalone HTML report downloader (`src/lib/selling-report.ts`), and explicit analysis saving.
- **Snapshot History & Deletion (`/dashboard/records`)**: Updated `RecordsViewer.tsx` and `analysis.service.ts` to inspect immutable saved comparison/simulation snapshots (preserved even if source offers change), download reports, and delete analyses with confirmation.
- **Automated Verification (`tests/phase4-selling-engine.test.ts`)**: Full unit and integration test suite covering financial accuracy, decimal rounding, edge cases, simulation non-mutability, snapshot immutability, IDOR/CSRF/auth security, and duplicate-save protection.

## Phase 5 Deliverables

- **Shared Deterministic Decimal Engine (`src/lib/finance/selling-calculator.ts`)**: Browser- and server-safe `decimal.js` engine guaranteeing zero-drift calculation parity offline and online.
- **Bilingual Rule-Based Selling Guidance (`src/lib/finance/rule-based-advisor.ts`, `src/server/ai/rule-based-advisor.service.ts`)**: Always-available English & Hindi deterministic guidance functioning without any API key or internet connection.
- **Configurable Server-Side Gemini Integration (`@google/genai`, `src/server/ai/config.ts`, `prompts.ts`, `gemini.service.ts`, `advisor.service.ts`, `/api/advisor`)**: Safe status lifecycle (`NOT_CONFIGURED | CONFIGURED | UNAVAILABLE | ERROR`), strict prompt-injection boundaries, 15s timeout, Zod schema validation, per-user rate limiting, and ownership enforcement without exposing keys or altering financial math.
- **PWA, Private IndexedDB & Conflict-Safe Sync (`src/app/manifest.ts`, `public/sw.js`, `src/lib/offline/indexeddb.ts`, `sync-engine.ts`, `/api/offline/bootstrap`)**: Installable app icons & prompt, offline deterministic comparisons/simulations, user-scoped IndexedDB caching, local drafts, `clientSyncId` duplicate prevention across crops/offers/analyses, `409 SYNC_CONFLICT` detection & explicit resolution (`KEEP_SERVER` / `OVERWRITE_SERVER`), and private cache clearing on logout.
- **AI Advisor & Offline Workspace (`/dashboard/advisor`, `AdvisorWorkspace.tsx`, updated `DashboardShell.tsx` & `SmartSellingWorkspace.tsx`)**: Added `"AI Advisor"` workspace, connectivity/sync indicator, language toggle, offline draft manager, conflict resolution panel, and clear separation between deterministic results, Rule-Based Guidance, and optional Gemini AI responses.
- **Automated Verification (`tests/phase5-ai-offline.test.ts`)**: Comprehensive Phase 5 test suite validating keyless operation, Gemini error/timeout/injection/output safety, bilingual rules, IndexedDB isolation, calculation parity, `409` conflict resolution, deduplication, and logout cache wiping.

## Phase 6 Production Readiness Deliverables

- **Session & Proxy Security Hardening**: Enforced persistent, non-placeholder `SESSION_SECRET` (>= 32 chars) in production without ephemeral fallbacks; preserved strict `HttpOnly`, `SameSite=Lax`, host-only cookies (`Secure` in production); added trusted-proxy IP parsing (`TRUST_PROXY`, `TRUSTED_PROXY_HOPS`) and email-independent-of-IP login brute-force + registration rate limiting.
- **No-Fallback Real Database & Health Checks**: Removed `createMockPrismaClient()` completely so DB outages fail visibly and `/api/health` reports `503 degraded`; documented SQLite backup/restore and cloud PostgreSQL migration in `docs/PRODUCTION-DATABASE-PLAN.md`.
- **Framework & Lockfile Hygiene**: Upgraded Next.js & `eslint-config-next` to `16.5.0` (resolving Next.js advisories), moved `fake-indexeddb` to `devDependencies`, and standardized `package-lock.json` (`bun.lock` removed).
- **Functional Completeness**: Wired optional `productionCostTotal` through crop Zod validation, services, and `CropsManager`; consolidated offline hydration into `OfflineWorkspaceProvider` (`DashboardShell`) and wired offline queue, `expectedUpdatedAt` conflict checks, and dirty-form draft preservation into `CropsManager` & `OffersManager`; updated `/contact` with verified maintainer details and strengthened non-text Gemini model validation.

## Phase 7 Vercel & Neon PostgreSQL Deliverables

- **Prisma 7 & `@prisma/adapter-pg` Migration**: Upgraded `prisma` and `@prisma/client` to `7.10.1`, added `prisma.config.ts` (`DIRECT_URL` / `DATABASE_URL` without build-time DB connections), switched `prisma/schema.prisma` to `provider = "postgresql"`, and replaced `src/server/db/prisma.ts` with a lazily initialized `@prisma/adapter-pg` + `pg.Pool` singleton.
- **PostgreSQL Migrations & SQLite History Preservation**: Generated clean PostgreSQL DDL (`prisma/migrations/20261205080000_postgresql_init`) while preserving all original SQLite migrations verbatim in `prisma/sqlite-history/`.
- **Vercel Build & Proxy Compatibility**: Updated `next.config.ts` (`serverExternalPackages` for `pg`/`@prisma/adapter-pg`/`@prisma/client`, standard Vercel output), added case-insensitive PostgreSQL search filters (`mode: "insensitive"`), and added Vercel edge proxy/origin support in `env.ts` and `security.ts`.
- **PostgreSQL Test Harness**: Migrated integration tests to an isolated real PostgreSQL TCP test server (`tests/helpers/pg-test-db.ts` via PGlite) executing actual PostgreSQL migrations.

## Known Scope Boundaries

- Live Neon database provisioning, running `npx prisma migrate deploy` against the hosted Neon `DIRECT_URL`, and linking/deploying on Vercel occur in the user's cloud accounts using the documented environment variables.
- Report exports currently generate standalone downloadable HTML client-side (`src/lib/selling-report.ts`) from `SellingAnalysis` snapshots; the `SavedReport` table remains ready for future server-archived report records.
