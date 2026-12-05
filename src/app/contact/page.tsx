import Link from "next/link";
import { Mail, ExternalLink } from "lucide-react";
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

        <section className="mt-8 space-y-4 rounded-2xl border border-border-subtle bg-surface p-6 text-sm text-muted-text">
          <h2 className="text-lg font-semibold text-charcoal">
            Project Maintainer &amp; Repository
          </h2>
          <p>
            Have feedback on selling expense categories, regional Bihar market
            workflows, or security disclosures? Reach out directly via the
            verified project channels below.
          </p>

          <dl className="space-y-3 pt-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <dt className="inline-flex items-center gap-1.5 font-semibold text-charcoal">
                <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
                Maintainer Email:
              </dt>
              <dd>
                <a
                  href="mailto:nitishkumarpal903@gmail.com"
                  className="font-medium text-primary hover:underline"
                >
                  nitishkumarpal903@gmail.com
                </a>
              </dd>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <dt className="inline-flex items-center gap-1.5 font-semibold text-charcoal">
                <ExternalLink
                  className="h-4 w-4 text-primary"
                  aria-hidden="true"
                />
                Source Repository:
              </dt>
              <dd>
                <a
                  href="https://github.com/webdesgin5654/agriprofit-ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-primary hover:underline"
                >
                  github.com/webdesgin5654/agriprofit-ai
                </a>
              </dd>
            </div>
          </dl>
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
