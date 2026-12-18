import type { Metadata } from "next";
import { AuthCard, TextLink } from "@/components/auth/ui";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Wachtwoord vergeten", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Wachtwoord vergeten"
      intro="Geef je e-mailadres en we sturen je een link om een nieuw wachtwoord te kiezen."
      footer={<TextLink href="/inloggen">Terug naar inloggen</TextLink>}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
