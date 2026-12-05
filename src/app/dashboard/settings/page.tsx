import { Suspense } from "react";
import type { Metadata } from "next";
import { requireCurrentUser } from "@/server/auth/dal";
import { getUserProfile } from "@/server/services/profile.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { SettingsForm } from "@/components/dashboard/SettingsForm";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "Settings — AgriProfit AI",
  description: "Manage your AgriProfit AI profile, district, and preferences.",
};

async function SettingsPageContent() {
  const user = await requireCurrentUser();
  const profile = await getUserProfile(user.id);

  return (
    <DashboardShell
      user={user}
      breadcrumb="Settings"
      pageTitle="Settings"
      pageSubtitle="Update your profile details, regional Bihar district, and language preference."
    >
      <SettingsForm initialProfile={profile} />
    </DashboardShell>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <SettingsPageContent />
    </Suspense>
  );
}
