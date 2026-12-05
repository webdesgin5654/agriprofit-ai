"use client";

import type { ReactNode } from "react";
import {
  OfflineWorkspaceContext,
  useStandaloneOfflineWorkspace,
} from "@/components/offline/useOfflineWorkspace";

interface OfflineWorkspaceProviderProps {
  userId?: string;
  children: ReactNode;
}

/**
 * Shares a single IndexedDB hydration and /api/offline/bootstrap sync lifecycle
 * across DashboardShell and nested workspace components.
 */
export function OfflineWorkspaceProvider({
  userId,
  children,
}: OfflineWorkspaceProviderProps) {
  const value = useStandaloneOfflineWorkspace(userId);
  return (
    <OfflineWorkspaceContext.Provider value={value}>
      {children}
    </OfflineWorkspaceContext.Provider>
  );
}
