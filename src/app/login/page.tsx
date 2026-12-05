import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUserIfReachable } from "@/server/auth/dal";

export const metadata: Metadata = {
  title: "Sign In — AgriProfit AI",
  description:
    "Sign in to your AgriProfit AI account to access your crop selling workspace.",
};

async function RedirectIfAuthenticated() {
  const user = await getCurrentUserIfReachable();
  if (user) {
    redirect("/dashboard");
  }
  return null;
}

export default function LoginPage() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>
      <AuthSplitLayout
        title="Welcome back"
        subtitle="Sign in to continue to your AgriProfit AI selling workspace."
      >
        <LoginForm />
      </AuthSplitLayout>
    </>
  );
}
