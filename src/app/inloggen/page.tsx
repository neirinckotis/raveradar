import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard, TextLink } from "@/components/auth/ui";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Inloggen", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthCard
      title="Inloggen"
      intro="Log in om je bewaarde events en gevolgde DJ's op al je toestellen te zien."
      footer={
        <>
          Nog geen account? <TextLink href="/registreren">Maak er gratis een</TextLink>
        </>
      }
    >
      <Suspense fallback={<div className="h-72 animate-pulse rounded-md bg-surface" aria-hidden="true" />}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
