import { Suspense } from "react";
import type { Metadata } from "next";
import { requireCurrentUser } from "@/server/auth/dal";
import { getDashboardOverview } from "@/server/services/dashboard.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AnalyticsView } from "@/components/dashboard/AnalyticsView";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "Analytics — AgriProfit AI",
  description:
    "Visual analytics derived strictly from your saved crop profiles and market offers.",
};

async function AnalyticsPageContent() {
  const user = await requireCurrentUser();
  const overview = await getDashboardOverview(user.id);

  return (
    <DashboardShell
      user={user}
      breadcrumb="Analytics"
      pageTitle="Analytics"
      pageSubtitle="Visual summaries computed strictly from your saved crop profiles, user-entered market offers, and analyses."
    >
      <AnalyticsView overview={overview} />
    </DashboardShell>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AnalyticsPageContent />
    </Suspense>
  );
}
