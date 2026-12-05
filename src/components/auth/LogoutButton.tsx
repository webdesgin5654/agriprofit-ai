"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut } from "lucide-react";

function clearPrivateClientCaches(): void {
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
    if ("indexedDB" in window) {
      window.indexedDB.deleteDatabase("agriprofit-private");
    }
  } catch {
    // Ignore storage cleanup errors in restricted browser modes.
  }
}

export function LogoutButton() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
      });
    } finally {
      clearPrivateClientCaches();
      router.push("/");
      router.refresh();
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
