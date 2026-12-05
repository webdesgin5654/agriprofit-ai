import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthSplitLayout } from "@/components/auth/AuthSplitLayout";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getCurrentUserIfReachable } from "@/server/auth/dal";

export const metadata: Metadata = {
  title: "Create Free Account — AgriProfit AI",
  description:
    "Register for AgriProfit AI to compare market offers and maximize net crop selling earnings.",
};

async function RedirectIfAuthenticated() {
  const user = await getCurrentUserIfReachable();
  if (user) {
    redirect("/dashboard");
  }
  return null;
}

export default function RegisterPage() {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfAuthenticated />
      </Suspense>
      <AuthSplitLayout
        title="Create your free account"
        subtitle="Start comparing market offers and selling expenses with clear net-earnings calculations."
      >
        <RegisterForm />
      </AuthSplitLayout>
    </>
  );
}
