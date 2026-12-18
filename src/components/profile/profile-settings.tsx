"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/button";
import { LogoLoader } from "@/components/ui/logo-loader";
import { CheckIcon, PencilIcon } from "@/components/ui/icons";
import { getBrowserClient } from "@/lib/supabase/client";

const USERNAME_RE = /^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/;

/**
 * Account: username + "Profiel openbaar" switch. The public profile (raves.be/profiel/<naam>) is
 * where the QR code on a Rave Wallpaper leads. Hidden until the public-profile SQL has run.
 */
export function ProfileSettings({ userId }: { userId: string }) {
  const [p, setP] = useState<{ username: string; isPublic: boolean } | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    void getBrowserClient()
      ?.from("profiles")
      .select("username, is_public")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!error && data?.username) setP({ username: data.username, isPublic: data.is_public });
      });
  }, [userId]);

  if (!p) return null;

  async function save(patch: { username?: string; is_public?: boolean }) {
    const client = getBrowserClient();
    if (!client || !p) return false;
    setPending(true);
    setMsg(null);
    const { error } = await client.from("profiles").update(patch).eq("id", userId);
    setPending(false);
    if (error) {
      setMsg({
        tone: "error",
        text: error.code === "23505" ? "Die gebruikersnaam is al bezet. Kies een andere." : "Opslaan lukte niet. Probeer het opnieuw.",
      });
      return false;
    }
    setP({ username: patch.username ?? p.username, isPublic: patch.is_public ?? p.isPublic });
    return true;
  }

  async function saveUsername(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const username = draft.trim().toLowerCase();
    if (username === p!.username) return setEditing(false);
    if (!USERNAME_RE.test(username))
      return setMsg({ tone: "error", text: "3 tot 24 tekens: kleine letters, cijfers en streepjes (niet aan het begin of einde)." });
    if (await save({ username })) {
      setEditing(false);
      setMsg({ tone: "success", text: "Je gebruikersnaam is aangepast. Download je wallpapers opnieuw, zodat de QR-code klopt." });
    }
  }

  return (
    <section className="rounded-lg border border-line bg-surface p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight">Openbaar profiel</h2>
          <p className="mt-1 text-sm text-silver">
            De QR-code op je Rave Wallpaper leidt hierheen. Openbaar: iedereen met de link ziet je naam, foto en gevolgde DJ&apos;s. Nooit je
            e-mailadres.
          </p>
        </div>
        <label className="flex shrink-0 cursor-pointer items-center gap-3 text-sm font-medium">
          <span>{p.isPublic ? "Openbaar" : "Privé"}</span>
          <input
            type="checkbox"
            role="switch"
            checked={p.isPublic}
            disabled={pending}
            onChange={(e) => void save({ is_public: e.target.checked })}
            className="peer sr-only"
          />
          <span className="relative h-7 w-12 rounded-full bg-line-strong transition-colors after:absolute after:left-1 after:top-1 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-lime peer-checked:after:translate-x-5 peer-checked:after:bg-midnight peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-lime" />
        </label>
      </div>

      <div className="mt-5">
        {editing ? (
          <form onSubmit={saveUsername} className="flex flex-wrap items-center gap-2">
            <span className="text-silver">raves.be/profiel/</span>
            <label htmlFor="username" className="sr-only">
              Gebruikersnaam
            </label>
            <input
              id="username"
              value={draft}
              onChange={(e) => setDraft(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24))}
              onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="h-10 w-48 rounded-md border border-line-strong bg-midnight px-3 text-white focus:border-lime focus:outline-none"
            />
            <button type="submit" disabled={pending} className={buttonClasses({ size: "sm" })}>
              {pending ? <LogoLoader size={14} label="" tone="current" /> : <CheckIcon className="size-4" />} Opslaan
            </button>
            <button type="button" onClick={() => setEditing(false)} className={buttonClasses({ variant: "ghost", size: "sm" })}>
              Annuleren
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {p.isPublic ? (
              <Link href={`/profiel/${p.username}`} className="font-medium text-lime hover:underline">
                raves.be/profiel/{p.username}
              </Link>
            ) : (
              <span className="font-medium">raves.be/profiel/{p.username}</span>
            )}
            <button
              type="button"
              onClick={() => {
                setDraft(p.username);
                setMsg(null);
                setEditing(true);
              }}
              aria-label="Gebruikersnaam wijzigen"
              title="Gebruikersnaam wijzigen"
              className="grid size-8 place-items-center rounded-full text-silver hover:bg-line hover:text-lime"
            >
              <PencilIcon className="size-4" />
            </button>
          </div>
        )}
        {msg && (
          <p role={msg.tone === "error" ? "alert" : "status"} className={msg.tone === "error" ? "mt-3 text-sm text-danger" : "mt-3 text-sm text-lime"}>
            {msg.text}
          </p>
        )}
      </div>
    </section>
  );
}
