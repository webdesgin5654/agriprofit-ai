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

## Implemented Features (Through Phase 2)

- **Public Landing Page (`/`)**: Mobile-first AgriTech SaaS landing page explaining the fair-pricing problem, 5-step workflow, core capabilities, trust/transparency commitments, and an explicitly labeled illustrative example.
- **Split-Screen Sign Up (`/register`) & Sign In (`/login`)**: Accessible forms with Zod client/server validation, strong password policy, password visibility toggles, and duplicate email protection.
- **Database-Backed Session Authentication**: `bcryptjs` password hashing, cryptographically random tokens stored as HMAC-SHA256 hashes in SQLite (`Session` table), HTTP-only `SameSite=Lax` cookies (`Secure` in production), session rotation against fixation, login rate limiting, and same-origin CSRF checks.
- **Protected Workspace Shell (`/dashboard`)**: Verified server-side via Next.js 16 `proxy.ts` and database-backed `requireCurrentUser()`, with working session-revoking logout (`/api/auth/logout`).
- **Health Check (`/api/health`)**: Safe service and SQLite connectivity check.

## Technology Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript (strict mode)
- **Styling & Icons**: Tailwind CSS v4, Lucide Icons
- **Database & ORM**: Prisma ORM (`7.10.1`) with SQLite via `@prisma/adapter-better-sqlite3` (`7.10.1`)
- **Authentication & Security**: `bcryptjs`, Node `crypto` HMAC-SHA256 sessions, HTTP-only cookies, Zod validation
- **Testing**: Vitest (`5.1.2`)
- **AI (Phase 5)**: Google Gemini API (server-side only)

## Local Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Update `.env` with a strong `SESSION_SECRET` (at least 32 characters, mandatory for authentication) and local `DATABASE_URL="file:./dev.db"`. Keep `.env` untracked.

3. **Apply database migrations and generate Prisma Client**:
   ```bash
   npm run db:migrate
   npm run db:generate
   ```
   `DATABASE_URL="file:./dev.db"` continues to use `prisma/dev.db`; `prisma.config.ts` resolves the relative URL against the schema directory. The test, typecheck, development, and build scripts generate the client before running.

4. **Run verification checks**:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```

5. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) to view the landing page, `/register` to create an account, `/login` to sign in, `/dashboard` for the protected workspace, and `/api/health` for health checks.

## Architecture & Status

- Detailed architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- Phase tracking: [`docs/DEVELOPMENT-STATUS.md`](docs/DEVELOPMENT-STATUS.md)

Currently at **Phase 2: Landing page and authentication**.

## Prisma 7, SQLite Migrations, and Recovery

The project uses the Prisma 7 ESM `prisma-client` generator. Its generated client is written to the ignored `src/generated/prisma/` directory. The root `prisma.config.ts` loads environment variables and supplies the SQLite URL to Prisma CLI commands; the runtime uses one `PrismaClient` instance with `@prisma/adapter-better-sqlite3`. SQLite timestamps use `unixepoch-ms` to remain compatible with databases created by Prisma 6. Historical migration directories are retained and must not be rewritten.

Use these commands for routine database work:

```bash
npm run db:generate
npm run db:status
npm run db:migrate   # local development; creates and applies migrations
npm run db:deploy    # applies committed migrations without creating new ones
```

Before any database upgrade, stop the application and create a timestamped backup outside the repository. For example, in PowerShell:

```powershell
$backupDir = Join-Path $env:LOCALAPPDATA "AgriProfitAI\backups"
New-Item -ItemType Directory -Force $backupDir | Out-Null
$backup = Join-Path $backupDir ("dev-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".db")
Copy-Item "prisma\dev.db" $backup
```

Verify the backup by opening a copy with SQLite and running `PRAGMA integrity_check` before relying on it. For recovery, stop the application, preserve the current database under a separate name, restore the verified backup to the configured path, then verify integrity and run `npm run db:status`. Never run `prisma migrate reset` on a database containing user data or delete migration history.

Security remediation selected Prisma CLI, Client, and the SQLite adapter at `7.10.1`. The Prisma 7.10.1 config dependency pins `effect@3.20.0`; the package override selects the compatible patched `effect@3.22.1`. `deepmerge-ts` resolves to patched `8.0.2`. The original high-severity findings were covered by GHSA-ggr8-5vv4-36mx (`deepmerge-ts`) and GHSA-7589-6fvf-x4pw (`effect`); the final `npm audit` reports zero vulnerabilities. Validation details and scope limitations are recorded in `docs/DEVELOPMENT-STATUS.md`.
