import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Calculator } from "lucide-react";
import { requireCurrentUser } from "@/server/auth/dal";
import { listAllUserCropOptions } from "@/server/services/crop.service";
import { listSellingRecords } from "@/server/services/analysis.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { RecordsViewer } from "@/components/dashboard/RecordsViewer";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "Selling Records — AgriProfit AI",
  description:
    "Review saved selling analyses showing gross revenue, expenses, and net earnings.",
};

async function RecordsPageContent() {
  const user = await requireCurrentUser();
  const [initialData, cropOptions] = await Promise.all([
    listSellingRecords(user.id, { page: "1", pageSize: "10" }),
    listAllUserCropOptions(user.id),
  ]);

  return (
    <DashboardShell
      user={user}
      breadcrumb="Selling Records"
      pageTitle="Selling Records"
      pageSubtitle="Historical selling analyses saved in your account with gross revenue, itemized expenses, and net earnings."
      actionSlot={
        <Link
          href="/dashboard/selling"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-forest"
        >
          <Calculator className="h-4 w-4" aria-hidden="true" />
          Smart Selling Engine
        </Link>
      }
    >
      <RecordsViewer initialData={initialData} cropOptions={cropOptions} />
    </DashboardShell>
  );
}

export default function RecordsPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <RecordsPageContent />
    </Suspense>
  );
}
