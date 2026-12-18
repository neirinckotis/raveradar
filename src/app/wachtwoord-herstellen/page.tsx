import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/ui";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Nieuw wachtwoord", robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Nieuw wachtwoord" intro="Kies een nieuw wachtwoord voor je account.">
      <ResetPasswordForm />
    </AuthCard>
  );
}
