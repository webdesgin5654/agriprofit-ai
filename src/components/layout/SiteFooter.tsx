import Link from "next/link";
import { BrandLogo } from "@/components/layout/BrandLogo";

const FOOTER_LINKS = [
  { href: "/#about", label: "About" },
  { href: "/#features", label: "Features" },
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/contact", label: "Contact" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border-subtle bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="max-w-md space-y-2">
            <BrandLogo href="/" showTagline />
            <p className="text-sm text-muted-text">
              AgriTech Bihar decision support focused on transparent crop
              selling comparisons and net earnings clarity.
            </p>
          </div>

          <nav aria-label="Footer">
            <ul className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium text-charcoal">
              {FOOTER_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex min-h-10 items-center transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-border-subtle pt-6 text-xs text-muted-text sm:flex-row sm:items-center sm:justify-between">
          <p>AgriProfit AI — PromptWars x Quad Patna Project</p>
          <p>
            Calculations use user-entered data. Always confirm buyer terms and
            mandi receipts before selling.
          </p>
        </div>
      </div>
    </footer>
  );
}
