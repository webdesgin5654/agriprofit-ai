import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Calculator } from "lucide-react";
import { requireCurrentUser } from "@/server/auth/dal";
import { getGeminiConfigurationStatus } from "@/server/ai/config";
import { listUserSellingAnalyses } from "@/server/services/selling-analysis.service";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { AdvisorWorkspace } from "@/components/dashboard/AdvisorWorkspace";
import DashboardLoading from "@/app/dashboard/loading";

export const metadata: Metadata = {
  title: "AI Selling Advisor & Offline Sync — AgriProfit AI",
  description:
    "Bilingual Rule-Based Selling Guidance, optional server-side Gemini AI explanations, and offline-first synchronization.",
};

interface AdvisorPageProps {
  searchParams: Promise<{ analysisId?: string }>;
}

async function AdvisorPageContent({ searchParams }: AdvisorPageProps) {
  const user = await requireCurrentUser();
  const resolvedParams = await searchParams;
  const [analyses] = await Promise.all([
    listUserSellingAnalyses(user.id, 25),
  ]);
  const geminiStatus = getGeminiConfigurationStatus();

  return (
    <DashboardShell
      user={user}
      breadcrumb="AI Advisor"
      pageTitle="AI Selling Advisor & Offline Workspace"
      pageSubtitle="Bilingual Rule-Based Guidance works anytime—even offline or without an API key—anchored to deterministic calculations, with optional Gemini AI synthesis when configured."
      actionSlot={
        <Link
          href="/dashboard/selling"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-charcoal hover:bg-muted-surface"
        >
          <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />
          Smart Selling Engine
        </Link>
      }
    >
      <AdvisorWorkspace
        userId={user.id}
        initialGeminiStatus={geminiStatus}
        initialAnalyses={analyses}
        initialSelectedAnalysisId={resolvedParams.analysisId}
      />
    </DashboardShell>
  );
}

export default function AdvisorPage(props: AdvisorPageProps) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <AdvisorPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}
