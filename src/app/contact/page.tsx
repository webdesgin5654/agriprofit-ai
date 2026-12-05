import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold text-charcoal">Contact</h1>
        <p className="mt-4 text-base text-muted-text">
          AgriProfit AI is an independent AgriTech Bihar project built for
          PromptWars x Quad Patna, focused on fair pricing during the crop
          selling stage.
        </p>
        <section className="mt-8 space-y-3 rounded-2xl border border-border-subtle bg-surface p-6 text-sm text-muted-text">
          <h2 className="text-lg font-semibold text-charcoal">
            Project Feedback &amp; Transparency
          </h2>
          <p>
            Have feedback on selling expense categories or market comparison
            workflows? Sign in to test upcoming workspace features or review the
            open project documentation in the repository.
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
