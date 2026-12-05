import { Suspense } from "react";
import type { Metadata } from "next";
import { requireCurrentUser } from "@/server/auth/dal";
import { listAllUserCropOptions } from "@/server/services/crop.service";
import { listOffers } from "@/server/services/offer.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { OffersManager } from "@/components/dashboard/OffersManager";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "Market Offers — AgriProfit AI",
  description:
    "Record and manage user-entered buyer quotes and itemized selling expenses.",
};

interface OffersPageProps {
  searchParams: Promise<{ cropProfileId?: string }>;
}

async function OffersPageContent({
  searchParams,
}: {
  searchParams: Promise<{ cropProfileId?: string }>;
}) {
  const user = await requireCurrentUser();
  const sp = await searchParams;
  const cropFilter = sp.cropProfileId?.trim() || undefined;

  const [initialData, cropOptions] = await Promise.all([
    listOffers(user.id, {
      cropProfileId: cropFilter,
      page: "1",
      pageSize: "10",
    }),
    listAllUserCropOptions(user.id),
  ]);

  const validInitialCropFilter =
    cropFilter && cropOptions.some((c) => c.id === cropFilter)
      ? cropFilter
      : "ALL";

  return (
    <DashboardShell
      user={user}
      breadcrumb="Market Offers"
      pageTitle="Market Offers"
      pageSubtitle="Log buyer, mandi, and FPO offers with itemized transport, commission, packaging, loading, and storage expenses."
    >
      <OffersManager
        userId={user.id}
        initialData={initialData}
        cropOptions={cropOptions}
        initialCropFilter={validInitialCropFilter}
      />
    </DashboardShell>
  );
}

export default function OffersPage({ searchParams }: OffersPageProps) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <OffersPageContent searchParams={searchParams} />
    </Suspense>
  );
}
