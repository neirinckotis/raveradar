"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { authErrorMessage, safeNext } from "@/lib/auth/messages";
import { Field, FormMessage, SubmitButton, TextLink } from "./ui";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("volgende"));
  const linkError = params.get("fout") === "link";
  const [error, setError] = useState<string | null>(linkError ? "Deze link is verlopen of al gebruikt. Vraag een nieuwe aan." : null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const client = getBrowserClient();
    if (!client) return setError("Accounts zijn nog niet beschikbaar.");
    setPending(true);
    setError(null);
    const { error } = await client.auth.signInWithPassword({
      email: String(form.get("email") ?? "").trim(),
      password: String(form.get("password") ?? ""),
    });
    if (error) {
      setPending(false);
      return setError(authErrorMessage(error));
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate={false}>
      {error && <FormMessage>{error}</FormMessage>}
      <Field id="email" name="email" type="email" label="E-mailadres" autoComplete="email" required />
      <Field id="password" name="password" type="password" label="Wachtwoord" autoComplete="current-password" required />
      <div className="-mt-2 text-right text-sm">
        <TextLink href="/wachtwoord-vergeten">Wachtwoord vergeten?</TextLink>
      </div>
      <SubmitButton pending={pending}>Inloggen</SubmitButton>
    </form>
  );
}
