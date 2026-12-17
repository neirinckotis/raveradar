import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard, TextLink } from "@/components/auth/ui";
import { LoginForm } from "@/components/auth/login-form";
import { PageLoader } from "@/components/ui/logo-loader";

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
      <Suspense fallback={<PageLoader minHeight="18rem" />}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
