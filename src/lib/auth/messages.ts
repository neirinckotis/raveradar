/** Supabase Auth errors in plain Dutch. */
export function authErrorMessage(error: { message?: string; code?: string; status?: number } | null | undefined) {
  if (!error) return "Er ging iets mis. Probeer het opnieuw.";
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "E-mailadres of wachtwoord klopt niet.";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed"))
    return "Je e-mailadres is nog niet bevestigd. Klik op de link in de mail die we je stuurden.";
  if (code === "user_already_exists" || msg.includes("already registered")) return "Er bestaat al een account met dit e-mailadres. Log in of herstel je wachtwoord.";
  if (code === "weak_password" || msg.includes("password should")) return "Kies een sterker wachtwoord: minstens 8 tekens.";
  if (code === "same_password") return "Kies een ander wachtwoord dan je huidige.";
  if (code.startsWith("over_") || error.status === 429 || msg.includes("rate limit"))
    return "Even te veel pogingen. Wacht een paar minuten en probeer het opnieuw.";
  if (code === "email_address_invalid" || msg.includes("invalid format")) return "Dit e-mailadres lijkt niet te kloppen.";
  if (code === "signup_disabled") return "Registreren is tijdelijk niet mogelijk.";
  if (msg.includes("failed to fetch") || msg.includes("network")) return "Geen verbinding. Controleer je internet en probeer opnieuw.";
  return "Er ging iets mis. Probeer het opnieuw.";
}

/** Only allow redirects to paths on this site. */
export function safeNext(value: string | null | undefined, fallback = "/account") {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : fallback;
}
