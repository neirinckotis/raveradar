"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { authErrorMessage } from "@/lib/auth/messages";
import { Field, FormMessage, SubmitButton } from "./ui";

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const displayName = String(form.get("name") ?? "").trim().slice(0, 60);
    if (password.length < 8) return setError("Kies een wachtwoord van minstens 8 tekens.");
    const client = getBrowserClient();
    if (!client) return setError("Accounts zijn nog niet beschikbaar.");
    setPending(true);
    setError(null);
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: displayName ? { display_name: displayName } : undefined,
        emailRedirectTo: `${window.location.origin}/auth/callback?volgende=/account`,
      },
    });
    setPending(false);
    if (error) return setError(authErrorMessage(error));
    if (data.session) {
      // E-mail confirmation is switched off: the account is ready.
      router.replace("/account");
      router.refresh();
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <FormMessage tone="success">
        Bijna klaar! We stuurden een mail naar <strong>{sentTo}</strong>. Klik op de link in die mail om je account te bevestigen. Niets gekregen? Kijk ook in je spam.
      </FormMessage>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      {error && <FormMessage>{error}</FormMessage>}
      <Field id="name" name="name" label="Naam" autoComplete="nickname" maxLength={60} hint="Zo spreken we je aan. Mag ook een bijnaam zijn." />
      <Field id="email" name="email" type="email" label="E-mailadres" autoComplete="email" required />
      <Field id="password" name="password" type="password" label="Wachtwoord" autoComplete="new-password" minLength={8} required hint="Minstens 8 tekens." />
      <SubmitButton pending={pending}>Account maken</SubmitButton>
    </form>
  );
}
