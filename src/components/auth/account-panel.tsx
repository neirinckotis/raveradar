"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/supabase/config";
import { useFavoriteIds } from "@/lib/favorites";
import { useFollowedIds } from "@/lib/following";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { buttonClasses } from "@/components/ui/button";
import { HeadphonesIcon, HeartIcon, LogoutIcon } from "@/components/ui/icons";
import { useAuth } from "./auth-provider";
import { Field, FormMessage, SubmitButton, TextLink } from "./ui";

type Profile = { display_name: string | null; city: string | null; avatar_url: string | null; role: "user" | "organizer" | "admin" };

const ROLE_LABEL = { user: "Raver", organizer: "Organisator", admin: "Beheerder" } as const;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export function AccountPanel() {
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const saved = useFavoriteIds();
  const followed = useFollowedIds();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(
    params.get("wachtwoord") === "ok" ? { tone: "success", text: "Je nieuwe wachtwoord is opgeslagen." } : null,
  );
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const userId = auth.status === "in" ? auth.userId : null;

  useEffect(() => {
    if (!userId) return;
    const client = getBrowserClient();
    client
      ?.from("profiles")
      .select("display_name, city, avatar_url, role")
      .eq("id", userId)
      .single()
      .then(({ data, error }) => {
        if (error) setMessage({ tone: "error", text: "Je profiel kon niet geladen worden. Vernieuw de pagina." });
        else setProfile(data as Profile);
      });
  }, [userId]);

  useEffect(() => {
    if (auth.status === "out") router.replace("/inloggen?volgende=/account");
  }, [auth.status, router]);

  if (auth.status !== "in" || !profile) {
    return (
      <div aria-hidden="true" className="flex flex-col gap-4">
        {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
        <div className="h-28 animate-pulse rounded-lg bg-surface" />
        <div className="h-72 animate-pulse rounded-lg bg-surface" />
      </div>
    );
  }
  const { userId: uid, email } = auth;

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const display_name = String(form.get("name") ?? "").trim().slice(0, 60) || null;
    const city = String(form.get("city") ?? "").trim().slice(0, 60) || null;
    const client = getBrowserClient();
    if (!client) return;
    setPending(true);
    const { error } = await client.from("profiles").update({ display_name, city }).eq("id", uid);
    setPending(false);
    if (error) return setMessage({ tone: "error", text: "Opslaan lukte niet. Probeer het opnieuw." });
    setProfile((p) => (p ? { ...p, display_name, city } : p));
    setMessage({ tone: "success", text: "Je profiel is opgeslagen." });
  }

  async function uploadAvatar(file: File | undefined) {
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) return setMessage({ tone: "error", text: "Kies een foto in JPG, PNG, WebP of AVIF." });
    if (file.size > 5 * 1024 * 1024) return setMessage({ tone: "error", text: "Deze foto is te groot. Maximaal 5 MB." });
    const client = getBrowserClient();
    if (!client) return;
    setUploading(true);
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `avatars/${uid}/${Date.now()}.${ext}`;
    const upload = await client.storage.from("media").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (upload.error) {
      setUploading(false);
      return setMessage({ tone: "error", text: "Uploaden lukte niet. Probeer een andere foto." });
    }
    const avatar_url = mediaUrl(path);
    const previous = profile?.avatar_url;
    const { error } = await client.from("profiles").update({ avatar_url }).eq("id", uid);
    setUploading(false);
    if (error) return setMessage({ tone: "error", text: "Je foto kon niet bewaard worden." });
    setProfile((p) => (p ? { ...p, avatar_url } : p));
    setMessage({ tone: "success", text: "Je profielfoto is aangepast." });
    // Clean up the old photo (best effort).
    const prefix = mediaUrl("");
    if (previous?.startsWith(prefix)) void client.storage.from("media").remove([previous.slice(prefix.length)]);
  }

  async function logout() {
    await getBrowserClient()?.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  const name = profile.display_name || email?.split("@")[0] || "Raver";

  return (
    <div className="flex flex-col gap-8">
      {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}

      <section className="flex flex-col items-start gap-5 rounded-lg border border-line bg-surface p-6 sm:flex-row sm:items-center">
        <ArtistAvatar name={name} photoUrl={profile.avatar_url ?? undefined} className="size-24 text-3xl" />
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold tracking-tight">{name}</p>
          <p className="truncate text-silver">{email}</p>
          <p className="mt-1 text-sm text-lime">{ROLE_LABEL[profile.role]}</p>
        </div>
        <label className={buttonClasses({ variant: "outline", className: "cursor-pointer" })}>
          {uploading ? "Uploaden…" : "Foto wijzigen"}
          <input type="file" accept={AVATAR_TYPES.join(",")} className="sr-only" disabled={uploading} onChange={(e) => uploadAvatar(e.target.files?.[0])} />
        </label>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <Link href="/favorieten" className="flex items-center gap-4 rounded-lg border border-line bg-surface p-5 hover:border-lime">
          <HeartIcon className="size-7 text-lime" />
          <span>
            <span className="block text-lg font-semibold">Bewaarde events</span>
            <span className="text-sm text-silver">{saved.length === 1 ? "1 event" : `${saved.length} events`}</span>
          </span>
        </Link>
        <Link href="/djs" className="flex items-center gap-4 rounded-lg border border-line bg-surface p-5 hover:border-lime">
          <HeadphonesIcon className="size-7 text-lime" />
          <span>
            <span className="block text-lg font-semibold">Gevolgde DJ&apos;s</span>
            <span className="text-sm text-silver">{followed.length === 1 ? "1 DJ" : `${followed.length} DJ's`}</span>
          </span>
        </Link>
      </section>

      <section className="rounded-lg border border-line bg-surface p-6">
        <h2 className="text-xl font-semibold tracking-tight">Profiel</h2>
        <form onSubmit={save} className="mt-5 flex flex-col gap-5">
          <Field id="name" name="name" label="Naam" defaultValue={profile.display_name ?? ""} maxLength={60} autoComplete="nickname" />
          <Field id="city" name="city" label="Woonplaats" defaultValue={profile.city ?? ""} maxLength={60} hint="Optioneel. Later tonen we events in jouw buurt eerst." />
          <SubmitButton pending={pending} className="sm:w-auto sm:self-start">
            Opslaan
          </SubmitButton>
        </form>
      </section>

      <section className="flex flex-col gap-3 text-sm text-silver sm:flex-row sm:items-center sm:justify-between">
        <TextLink href="/wachtwoord-vergeten">Wachtwoord wijzigen</TextLink>
        <button type="button" onClick={logout} className={buttonClasses({ variant: "outline" })}>
          <LogoutIcon /> Uitloggen
        </button>
      </section>
    </div>
  );
}
