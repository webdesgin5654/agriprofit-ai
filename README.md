# AgriProfit AI

**Sell Smarter. Earn Better.**

Built for **PromptWars x Quad Patna** — *AgriTech Bihar: Empowering Farmers Through Technology*.

## Problem Statement

Farmers often sell harvested crops using incomplete price comparisons. A higher offered price per quintal at a distant market does not guarantee higher take-home earnings because transportation, mandi commission, packaging, loading, storage, and incidental selling expenses significantly reduce the final payout.

AgriProfit AI focuses deeply on the **Selling** stage and **Fair Pricing** challenge by giving farmers a transparent, mobile-friendly decision platform that ranks market offers by **net selling earnings** and explains the trade-offs in clear, plain English.

## Proposed Solution

- **Deterministic Selling Engine**: Calculates gross revenue, itemized selling expenses, net selling earnings, and offer-to-offer earnings spread using exact arithmetic (`Gross Revenue - Total Selling Expenses`).
- **Explainable AI Assistant (Server-Side Gemini)**: Translates calculated results into clear explanations—covering why a market wins, key expense drivers, cost-saving ideas, risks, and practical next steps—without ever fabricating prices or doing financial math via AI.
- **What-If & Saved Reports**: Enables scenario testing, persisted historical comparisons, real analytics, and downloadable reports.
- **Offline Resilience**: Supports low-connectivity rural workflows with offline calculation access, cached user-owned records, and duplicate-safe sync.

## Implemented Features (Through Phase 5)

- **Public Landing Page (`/`) & Legal Routes**: Mobile-first AgriTech SaaS landing page explaining the fair-pricing problem, 5-step workflow, core capabilities, trust/transparency commitments, and informational `/privacy`, `/terms`, `/contact` pages.
- **Secure Authentication (`/register`, `/login`, `/api/auth/*`)**: Split-screen forms with Zod validation, `bcryptjs` password hashing, HMAC-SHA256 database-backed sessions (`Session` table), HTTP-only `SameSite=Lax` cookies, login rate limiting, same-origin CSRF verification, and server-side route protection (`src/proxy.ts` + `requireCurrentUser()`).
- **Dashboard & CRUD Workspace (`/dashboard`, `/dashboard/crops`, `/dashboard/offers`, `/dashboard/analytics`, `/dashboard/settings`)**: Real database-derived metrics, full Crop Profile and Market Offer CRUD with itemized selling expenses (`USER_ENTERED` labeled), search/filter/sort, Recharts analytics, and user profile management.
- **Deterministic Smart Selling Engine (`/dashboard/selling`, `/api/selling/*`)**:
  - Shared browser- and server-safe exact decimal arithmetic (`decimal.js`, `calculationVersion = 1.0.0`) with half-up INR rounding.
  - Transparent calculation of `Gross Revenue`, `Total Selling Expenses`, `Net Selling Earnings Before Production Costs`, `Net Earnings Per Quintal`, and `Spread`.
  - Multi-market ranking, stock eligibility checks, equal-earnings tie detection, and honest all-negative earnings warnings.
  - Interactive **What-If Simulator** comparing original vs. simulated scenarios side-by-side without altering saved `MarketOffer` records, plus offline browser computation fallback.
  - Explicit **Save Analysis** (`clientSyncId` duplicate protection) storing immutable JSON snapshots preserved even if source offers are later edited or deleted.
  - Recharts comparison charts, downloadable standalone HTML selling reports, and full snapshot inspection/deletion in **Selling Records** (`/dashboard/records`).
- **AI Selling Advisor & Offline-First Sync (`/dashboard/advisor`, `/api/advisor`, `/api/offline/bootstrap`)**:
  - **Keyless & Offline Bilingual Rule-Based Guidance**: Works 100% without a Gemini API key and offline in English and Hindi, explaining top markets, highest expense drivers, negative-earnings warnings, equal-earnings ties, and missing information honestly.
  - **Configurable Server-Side Gemini Integration (`@google/genai`)**: Activates automatically when a valid `GEMINI_API_KEY` is provided in server environment variables, exposing clear status (`NOT_CONFIGURED`, `CONFIGURED`, `UNAVAILABLE`, `ERROR`) with strict prompt-injection isolation, Zod output checks, and zero modification of deterministic numbers.
  - **PWA & Safe Offline Synchronization**: Installable manifest (`src/app/manifest.ts`), static-only service worker (`public/sw.js` + `/offline` fallback), user-scoped private IndexedDB (`agriprofit-private`), offline drafts, `clientSyncId` idempotent sync queue, explicit `409 SYNC_CONFLICT` detection & resolution (`Keep Server` vs `Overwrite Server`), and automatic private cache clearing on logout.

## Technology Stack

- **Framework**: Next.js `16.5.0` (App Router), React 19, TypeScript (strict mode)
- **Styling & Icons**: Tailwind CSS v4, Lucide Icons
- **Charts & Math**: Recharts, `decimal.js`
- **Database & ORM**: Prisma 7 (`7.10.1`, `prisma.config.ts`) with `@prisma/adapter-pg`, `pg`, and Neon PostgreSQL (archived SQLite history preserved in `prisma/sqlite-history/`)
- **Authentication & Security**: `bcryptjs`, Node `crypto` HMAC-SHA256 sessions, `HttpOnly` `SameSite=Lax` cookies (`Secure` in production), Vercel-aware trusted-proxy IP rate limiting, Zod validation
- **AI & Offline**: `@google/genai` (optional server-side integration), IndexedDB, Service Worker, `fake-indexeddb` & `@electric-sql/pglite` (dev/test only)
- **Testing**: Vitest (`5.1.2`)

## Local, Neon & Vercel Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```
   (`postinstall` runs `prisma generate` automatically without requiring a live database connection.)

2. **Configure Neon PostgreSQL & environment variables**:
   ```bash
   cp .env.example .env
   ```
   Generate a persistent 32-byte random `SESSION_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Set `DATABASE_URL` (Neon pooled URL with `?sslmode=require`), optional `DIRECT_URL` (Neon unpooled URL for migrations), and `SESSION_SECRET` in `.env` (locally) or **Vercel Environment Variables** (production). In `NODE_ENV=production`, the server **fails fast** if `SESSION_SECRET` is missing, shorter than 32 characters, or uses a placeholder value. Leave `GEMINI_API_KEY` empty for keyless mode. Keep `.env` untracked.

   - **Vercel Proxy & Origin**: When deployed on Vercel (`VERCEL=1`), `TRUST_PROXY` defaults to `true` and `APP_URL` falls back to `https://$VERCEL_URL` if unset (set `APP_URL` explicitly to your custom production domain).
   - **Cookies & Embedded Previews**: Session cookies use `HttpOnly`, `SameSite=Lax`, host-only path `/`, and `Secure` in production over HTTPS. Test authenticated sessions in a first-party browser tab (embedded third-party preview iframes block `SameSite=Lax` cookies by design).
   - **Offline Boundaries**: Cached reads, deterministic Smart Selling comparisons/What-If calculations, bilingual Rule-Based Guidance, and queued local drafts/creates/edits work offline via IndexedDB (`OfflineWorkspaceProvider`). Deletions and optional Gemini AI synthesis require an active internet connection.

3. **Apply PostgreSQL migrations to Neon and generate Prisma Client**:
   ```bash
   npx prisma migrate deploy
   npx prisma generate
   ```

4. **Run verification checks**:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```

5. **Start the production or development server**:
   ```bash
   npm run dev
   # or after npm run build:
   npm run start
   ```
   Open [http://localhost:3000](http://localhost:3000) to view the landing page, `/register` to create an account, `/login` to sign in, `/dashboard/selling` for the Smart Selling Engine, `/dashboard/advisor` for the AI & Offline Advisor, and `/api/health` for live database health checks.

## Architecture, Database & Status

- Detailed architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Neon PostgreSQL & Vercel setup plan: [`docs/PRODUCTION-DATABASE-PLAN.md`](docs/PRODUCTION-DATABASE-PLAN.md)
- Phase tracking: [`docs/DEVELOPMENT-STATUS.md`](docs/DEVELOPMENT-STATUS.md)

Currently at **Phase 7: Vercel & Neon PostgreSQL Deployment Readiness** (Prisma 7 + `@prisma/adapter-pg` migration and verification complete; ready for Neon + Vercel cloud provisioning).
