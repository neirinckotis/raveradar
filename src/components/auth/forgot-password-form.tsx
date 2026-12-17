"use client";

import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { authErrorMessage } from "@/lib/auth/messages";
import { Field, FormMessage, SubmitButton } from "./ui";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    const client = getBrowserClient();
    if (!client) return setError("Accounts zijn nog niet beschikbaar.");
    setPending(true);
    setError(null);
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?volgende=/wachtwoord-herstellen`,
    });
    setPending(false);
    if (error) return setError(authErrorMessage(error));
    setSent(true);
  }

  if (sent) {
    return (
      <FormMessage tone="success">
        Als er een account bestaat met dit e-mailadres, krijg je zo een mail met een link om een nieuw wachtwoord te kiezen. Open de link in deze browser.
      </FormMessage>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {error && <FormMessage>{error}</FormMessage>}
      <Field id="email" name="email" type="email" label="E-mailadres" autoComplete="email" required />
      <SubmitButton pending={pending}>Stuur herstellink</SubmitButton>
    </form>
  );
}
