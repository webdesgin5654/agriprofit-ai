"use client";

import { useRef, useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import { clearPrivateIndexedDb } from "@/lib/offline/indexeddb";

function isEmbeddedContext(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

async function clearPrivateClientCaches(): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("agriprofit_")) {
        window.localStorage.removeItem(key);
      }
    }
    for (const key of Object.keys(window.sessionStorage)) {
      if (key.startsWith("agriprofit_")) {
        window.sessionStorage.removeItem(key);
      }
    }
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "CLEAR_PRIVATE_CACHES",
      });
    }
    await clearPrivateIndexedDb();
  } catch {
    // Ignore storage cleanup errors in restricted browser modes.
  }
}

export function LogoutButton() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const logoutLockRef = useRef(false);

  async function handleLogout() {
    if (logoutLockRef.current) return;
    logoutLockRef.current = true;
    setIsLoggingOut(true);
    try {
      const headers: Record<string, string> = {};
      if (isEmbeddedContext()) {
        headers["X-AgriProfit-Embedded"] = "1";
      }
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers,
      });
    } finally {
      await clearPrivateClientCaches();
      // Full document navigation purges authenticated RSC payloads from client memory on logout.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoggingOut}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal transition-colors hover:bg-muted-surface disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isLoggingOut ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="h-4 w-4 text-forest" aria-hidden="true" />
      )}
      <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
    </button>
  );
}
