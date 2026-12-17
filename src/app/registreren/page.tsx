import type { Metadata } from "next";
import { AuthCard, TextLink } from "@/components/auth/ui";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Account maken", robots: { index: false } };

export default function RegisterPage() {
  return (
    <AuthCard
      title="Account maken"
      intro="Bewaar events en volg DJ's, op al je toestellen. Wat je op dit toestel al bewaarde, neem je mee."
      footer={
        <>
          Heb je al een account? <TextLink href="/inloggen">Log in</TextLink>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
