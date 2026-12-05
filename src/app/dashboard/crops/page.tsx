import { Suspense } from "react";
import type { Metadata } from "next";
import { requireCurrentUser } from "@/server/auth/dal";
import { listCrops } from "@/server/services/crop.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { CropsManager } from "@/components/dashboard/CropsManager";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "My Crops — AgriProfit AI",
  description:
    "Create, edit, search, and manage your agricultural crop profiles.",
};

async function CropsPageContent() {
  const user = await requireCurrentUser();
  const initialData = await listCrops(user.id, { page: "1", pageSize: "10" });

  return (
    <DashboardShell
      user={user}
      breadcrumb="My Crops"
      pageTitle="My Crops"
      pageSubtitle="Add and manage your harvest batches, quantities in quintals, production seasons, and harvest notes."
    >
      <CropsManager userId={user.id} initialData={initialData} />
    </DashboardShell>
  );
}

export default function CropsPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <CropsPageContent />
    </Suspense>
  );
}
