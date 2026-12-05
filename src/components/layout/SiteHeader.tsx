"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/layout/BrandLogo";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/#features", label: "Features" },
  { href: "/#about", label: "About" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <BrandLogo href="/" showTagline />

        <nav aria-label="Primary" className="flex items-center gap-2">
          <ul className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((item) => {
              const isCurrent = item.href === "/" && pathname === "/";
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isCurrent ? "page" : undefined}
                    className={
                      isCurrent
                        ? "inline-flex min-h-10 items-center rounded-lg border-b-2 border-primary px-3 py-2 text-sm font-semibold text-forest"
                        : "inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-medium text-charcoal transition-colors hover:bg-muted-surface hover:text-forest"
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="hidden items-center gap-2.5 md:flex md:pl-2">
            <Link
              href="/login"
              aria-current={pathname === "/login" ? "page" : undefined}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal transition-colors hover:bg-muted-surface"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              aria-current={pathname === "/register" ? "page" : undefined}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-forest"
            >
              Get Started
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex min-h-12 min-w-12 items-center justify-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 text-sm font-semibold text-charcoal hover:bg-muted-surface md:hidden"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </nav>
      </div>

      {mobileMenuOpen ? (
        <div
          id="mobile-primary-nav"
          className="border-t border-border-subtle bg-surface px-4 py-4 md:hidden"
        >
          <ul className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const isCurrent = item.href === "/" && pathname === "/";
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-12 items-center rounded-lg px-3 py-2 text-base font-medium text-charcoal hover:bg-muted-surface"
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-border-subtle pt-4">
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex min-h-12 items-center justify-center rounded-lg border border-border-subtle bg-surface px-4 py-2.5 text-base font-semibold text-charcoal hover:bg-muted-surface"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex min-h-12 items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-base font-semibold text-white hover:bg-forest"
            >
              Get Started
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
