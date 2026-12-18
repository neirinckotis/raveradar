import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { PageLoader } from "@/components/ui/logo-loader";
import { AccountPanel } from "@/components/auth/account-panel";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage() {
  return (
    <Container className="max-w-3xl py-10 sm:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Mijn Rave</p>
      <h1 className="mb-8 mt-2 text-5xl font-bold tracking-tight sm:text-6xl">Account</h1>
      <Suspense fallback={<PageLoader minHeight="40vh" />}>
        <AccountPanel />
      </Suspense>
    </Container>
  );
}
