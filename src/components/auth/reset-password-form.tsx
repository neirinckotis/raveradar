"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { authErrorMessage } from "@/lib/auth/messages";
import { useAuth } from "./auth-provider";
import { PageLoader } from "@/components/ui/logo-loader";
import { Field, FormMessage, SubmitButton, TextLink } from "./ui";

export function ResetPasswordForm() {
  const router = useRouter();
  const auth = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (auth.status === "loading") return <PageLoader minHeight="10rem" />;
  if (auth.status === "out") {
    return (
      <FormMessage>
        Deze link is verlopen of al gebruikt. <TextLink href="/wachtwoord-vergeten">Vraag een nieuwe herstellink aan</TextLink>.
      </FormMessage>
    );
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 8) return setError("Kies een wachtwoord van minstens 8 tekens.");
    if (password !== String(form.get("confirm") ?? "")) return setError("De twee wachtwoorden zijn niet hetzelfde.");
    const client = getBrowserClient();
    if (!client) return;
    setPending(true);
    setError(null);
    const { error } = await client.auth.updateUser({ password });
    setPending(false);
    if (error) return setError(authErrorMessage(error));
    router.replace("/account?wachtwoord=ok");
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {error && <FormMessage>{error}</FormMessage>}
      <Field id="password" name="password" type="password" label="Nieuw wachtwoord" autoComplete="new-password" minLength={8} required hint="Minstens 8 tekens." />
      <Field id="confirm" name="confirm" type="password" label="Herhaal je nieuwe wachtwoord" autoComplete="new-password" minLength={8} required />
      <SubmitButton pending={pending}>Wachtwoord opslaan</SubmitButton>
    </form>
  );
}
