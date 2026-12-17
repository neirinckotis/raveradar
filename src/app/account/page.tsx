import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { AccountPanel } from "@/components/auth/account-panel";

export const metadata: Metadata = { title: "Account", robots: { index: false } };

export default function AccountPage() {
  return (
    <Container className="max-w-3xl py-10 sm:py-14">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-lime">Jouw Raves.be</p>
      <h1 className="mb-8 mt-2 text-5xl font-bold tracking-tight sm:text-6xl">Account</h1>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-lg bg-surface" aria-hidden="true" />}>
        <AccountPanel />
      </Suspense>
    </Container>
  );
}
