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
- **Database & ORM**: Prisma ORM (`6.19.3`) with SQLite (local development) and PostgreSQL compatibility (cloud deployment)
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
   npx prisma migrate dev
   npx prisma generate
   ```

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
