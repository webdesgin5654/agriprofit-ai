"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Calculator,
  FileSpreadsheet,
  Home,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Scale,
  Settings,
  Sparkles,
  Sprout,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import type { AuthenticatedUser } from "@/server/auth/types";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { PWAInstallButton } from "@/components/offline/PWAInstallButton";
import { OfflineWorkspaceProvider } from "@/components/offline/OfflineWorkspaceProvider";
import { useOfflineWorkspace } from "@/components/offline/useOfflineWorkspace";

interface DashboardShellProps {
  user: AuthenticatedUser;
  breadcrumb: string;
  pageTitle: string;
  pageSubtitle?: string;
  actionSlot?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  {
    href: "/dashboard",
    label: "Overview",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/dashboard/crops",
    label: "My Crops",
    icon: Sprout,
    exact: false,
  },
  {
    href: "/dashboard/offers",
    label: "Market Offers",
    icon: Scale,
    exact: false,
  },
  {
    href: "/dashboard/selling",
    label: "Smart Selling",
    icon: Calculator,
    exact: false,
  },
  {
    href: "/dashboard/advisor",
    label: "AI Advisor",
    icon: Sparkles,
    exact: false,
  },
  {
    href: "/dashboard/records",
    label: "Selling Records",
    icon: FileSpreadsheet,
    exact: false,
  },
  {
    href: "/dashboard/analytics",
    label: "Analytics",
    icon: BarChart3,
    exact: false,
  },
  {
    href: "/dashboard/settings",
    label: "Settings",
    icon: Settings,
    exact: false,
  },
] as const;

export function DashboardShell(props: DashboardShellProps) {
  return (
    <OfflineWorkspaceProvider userId={props.user.id}>
      <DashboardShellInner {...props} />
    </OfflineWorkspaceProvider>
  );
}

function DashboardShellInner({
  user,
  breadcrumb,
  pageTitle,
  pageSubtitle,
  actionSlot,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const offline = useOfflineWorkspace(user.id);
  const attentionCount =
    offline.pendingCount + offline.conflictCount + offline.failedCount;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileMenuOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  function isActive(href: string, exact: boolean): boolean {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarNav = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="px-1">
          <BrandLogo href="/dashboard" inverted showTagline />
        </div>

        <nav aria-label="Workspace navigation" className="mt-8 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "flex min-h-11 items-center gap-3 rounded-xl bg-white/15 px-3.5 py-2.5 text-sm font-semibold text-white transition-colors"
                    : "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                }
              >
                <Icon
                  className={active ? "h-4 w-4 shrink-0 text-gold" : "h-4 w-4 shrink-0 text-white/75"}
                  aria-hidden="true"
                />
                <span className="whitespace-nowrap">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-8 space-y-3 border-t border-white/15 pt-4 text-xs text-white/80">
        <div className="rounded-xl bg-white/10 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              {offline.isOnline ? (
                <Wifi className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              )}
              {offline.isOnline ? "Online Ready" : "Offline Mode"}
            </span>
            {attentionCount > 0 ? (
              <Link
                href="/dashboard/advisor"
                onClick={() => setMobileMenuOpen(false)}
                className="font-semibold text-gold underline"
              >
                {attentionCount} sync
              </Link>
            ) : null}
          </div>
          {offline.conflictCount > 0 ? (
            <p className="mt-1 text-[11px] text-amber-200">
              {offline.conflictCount} sync conflict(s) need review.
            </p>
          ) : offline.pendingCount > 0 ? (
            <p className="mt-1 text-[11px] text-white/75">
              {offline.pendingCount} item(s) waiting to sync.
            </p>
          ) : null}
          <div className="mt-2">
            <PWAInstallButton compact />
          </div>
        </div>

        <div>
          <p className="truncate font-semibold text-white">{user.name}</p>
          <p className="mt-0.5 truncate text-white/75">{user.email}</p>
          <p className="mt-1 text-white/65">
            {user.district ? `${user.district}, ${user.state}` : user.state}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop Sidebar */}
      <aside className="hidden border-r border-border-subtle bg-forest px-5 py-6 text-white lg:flex lg:flex-col">
        {sidebarNav}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation menu"
        >
          <div
            className="fixed inset-0 bg-charcoal/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-forest px-5 py-6 text-white shadow-xl">
            <div className="mb-4 flex justify-end">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {sidebarNav}
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border-subtle bg-surface px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-surface text-charcoal hover:bg-muted-surface lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm text-muted-text">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 font-medium hover:text-charcoal whitespace-nowrap"
              >
                <Home className="h-4 w-4 text-primary" aria-hidden="true" />
                <span className="hidden sm:inline">Workspace</span>
              </Link>
              <span aria-hidden="true">/</span>
              <span className="truncate font-semibold text-charcoal">
                {breadcrumb}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            {!offline.isOnline ? (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900"
              >
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Offline Mode</span>
              </span>
            ) : attentionCount > 0 ? (
              <Link
                href="/dashboard/advisor"
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary/35 bg-muted-surface px-2.5 py-1.5 text-xs font-semibold text-forest hover:bg-muted-surface/70"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{attentionCount} Sync Pending</span>
              </Link>
            ) : null}

            <Link
              href="/dashboard/settings"
              className="hidden items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-medium text-muted-text transition-colors hover:bg-muted-surface hover:text-charcoal sm:inline-flex"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                {user.name.slice(0, 1).toUpperCase()}
              </span>
              <span className="max-w-36 truncate">{user.name}</span>
            </Link>
            <LogoutButton />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-charcoal sm:text-3xl">
                {pageTitle}
              </h1>
              {pageSubtitle ? (
                <p className="mt-1.5 max-w-2xl text-sm text-muted-text sm:text-base">
                  {pageSubtitle}
                </p>
              ) : null}
            </div>
            {actionSlot ? <div className="shrink-0">{actionSlot}</div> : null}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
}
