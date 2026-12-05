import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FileSpreadsheet } from "lucide-react";
import { requireCurrentUser } from "@/server/auth/dal";
import { listAllUserCropOptions } from "@/server/services/crop.service";
import { listAllUserOffers } from "@/server/services/offer.service";
import { listSellingRecords } from "@/server/services/analysis.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SmartSellingWorkspace } from "@/components/dashboard/SmartSellingWorkspace";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "Smart Selling Engine — AgriProfit AI",
  description:
    "Compare user-entered market offers, inspect itemized selling expenses, run What-If simulations, and save transparent selling analyses.",
};

async function SmartSellingPageContent() {
  const user = await requireCurrentUser();
  const [crops, offers, recordsSummary] = await Promise.all([
    listAllUserCropOptions(user.id),
    listAllUserOffers(user.id),
    listSellingRecords(user.id, { page: "1", pageSize: "1" }),
  ]);

  return (
    <DashboardShell
      user={user}
      breadcrumb="Smart Selling"
      pageTitle="Smart Selling Engine"
      pageSubtitle="Deterministic market comparison, itemized expense analysis, and What-If scenarios using your saved crops and buyer quotes."
      actionSlot={
        <Link
          href="/dashboard/records"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
        >
          <FileSpreadsheet className="h-4 w-4 text-primary" aria-hidden="true" />
          Selling Records
        </Link>
      }
    >
      <SmartSellingWorkspace
        userId={user.id}
        crops={crops}
        offers={offers}
        savedAnalysesCount={recordsSummary.total}
      />
    </DashboardShell>
  );
}

export default function SmartSellingPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <SmartSellingPageContent />
    </Suspense>
  );
}
