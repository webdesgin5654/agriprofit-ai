import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-charcoal">Privacy Notice</h1>
        <p className="mt-4 text-base text-muted-text">
          AgriProfit AI stores only the account and selling-comparison details
          you choose to provide. Passwords are stored exclusively as salted
          cryptographic hashes, and active sessions use HTTP-only cookies.
        </p>
        <section className="mt-8 space-y-3 rounded-2xl border border-border-subtle bg-surface p-6 text-sm text-muted-text">
          <h2 className="text-lg font-semibold text-charcoal">
            How Your Information Is Used
          </h2>
          <p>
            Your crop batches, buyer offers, and selling expense entries belong
            strictly to your account and are used solely to calculate and
            explain your selling comparisons.
          </p>
          <p>
            When you sign out, your server session is revoked and local private
            session caches are cleared.
          </p>
        </section>
        <div className="mt-8">
          <Link
            href="/"
            className="text-sm font-semibold text-primary hover:underline"
          >
            Back to Home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
