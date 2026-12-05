import Link from "next/link";

export default function OfflineFallbackPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12 text-center text-foreground">
      <div className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-forest">
          AgriProfit AI · Offline Fallback
        </p>
        <h1 className="mt-2 text-2xl font-bold text-charcoal">
          You are currently offline
        </h1>
        <p className="mt-3 text-sm text-muted-text">
          Private account pages require an active session or internet connection
          to fetch fresh server HTML. If you already loaded Smart Selling or AI
          Advisor, deterministic calculations, bilingual Rule-Based Guidance,
          and queued local drafts work offline; deletions and Gemini AI require
          reconnecting.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/dashboard/selling"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-forest"
          >
            Retry Smart Selling
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-sm font-semibold text-charcoal hover:bg-muted-surface"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
