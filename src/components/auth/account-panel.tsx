"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/supabase/config";
import { useFavoriteIds } from "@/lib/favorites";
import { useFollowedIds } from "@/lib/following";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { buttonClasses } from "@/components/ui/button";
import { LogoLoader, PageLoader } from "@/components/ui/logo-loader";
import { CheckIcon, HeadphonesIcon, HeartIcon, LogoutIcon, PlusIcon, ShieldIcon, UsersIcon } from "@/components/ui/icons";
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
  // Feedback shown right next to the button that was used.
  const [profileMsg, setProfileMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [photoMsg, setPhotoMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [uploading, setUploading] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(savedTimer.current), []);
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
      <div className="flex flex-col gap-4">
        {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
        <PageLoader minHeight="40vh" />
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
    setProfileMsg(null);
    const { error } = await client.from("profiles").update({ display_name, city }).eq("id", uid);
    setPending(false);
    if (error) return setProfileMsg({ tone: "error", text: "Opslaan lukte niet. Probeer het opnieuw." });
    setProfile((p) => (p ? { ...p, display_name, city } : p));
    setProfileMsg({ tone: "success", text: "Je profiel is opgeslagen." });
    setJustSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setJustSaved(false), 2500);
  }

  async function uploadAvatar(file: File | undefined) {
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) return setPhotoMsg({ tone: "error", text: "Kies een foto in JPG, PNG, WebP of AVIF." });
    if (file.size > 5 * 1024 * 1024) return setPhotoMsg({ tone: "error", text: "Deze foto is te groot. Maximaal 5 MB." });
    const client = getBrowserClient();
    if (!client) return;
    setUploading(true);
    setPhotoMsg(null);
    const ext = file.type.split("/")[1].replace("jpeg", "jpg");
    const path = `avatars/${uid}/${Date.now()}.${ext}`;
    const upload = await client.storage.from("media").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
    if (upload.error) {
      setUploading(false);
      return setPhotoMsg({ tone: "error", text: "Uploaden lukte niet. Probeer een andere foto." });
    }
    const avatar_url = mediaUrl(path);
    const previous = profile?.avatar_url;
    const { error } = await client.from("profiles").update({ avatar_url }).eq("id", uid);
    setUploading(false);
    if (error) return setPhotoMsg({ tone: "error", text: "Je foto kon niet bewaard worden." });
    setProfile((p) => (p ? { ...p, avatar_url } : p));
    setPhotoMsg({ tone: "success", text: "Je profielfoto is aangepast." });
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

      <section className="rounded-lg border border-line bg-surface p-6">
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <ArtistAvatar name={name} photoUrl={profile.avatar_url ?? undefined} className="size-24 text-3xl" />
        <div className="min-w-0 flex-1">
          <p className="text-2xl font-bold tracking-tight">{name}</p>
          <p className="truncate text-silver">{email}</p>
          <p className="mt-1 text-sm text-lime">{ROLE_LABEL[profile.role]}</p>
        </div>
        <label className={buttonClasses({ variant: "outline", className: "cursor-pointer" })}>
          {uploading ? (
            <>
              <LogoLoader size={16} label="" tone="current" /> Uploaden…
            </>
          ) : (
            "Foto wijzigen"
          )}
          <input type="file" accept={AVATAR_TYPES.join(",")} className="sr-only" disabled={uploading} onChange={(e) => uploadAvatar(e.target.files?.[0])} />
        </label>
        </div>
        {photoMsg && (
          <div className="mt-5">
            <FormMessage tone={photoMsg.tone}>{photoMsg.text}</FormMessage>
          </div>
        )}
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

      <section>
        <h2 className="mb-4 text-xl font-semibold tracking-tight">Events organiseren</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/event-toevoegen" className="flex items-center gap-4 rounded-lg border border-line bg-surface p-5 hover:border-lime">
            <PlusIcon className="size-7 text-lime" />
            <span>
              <span className="block text-lg font-semibold">Event toevoegen</span>
              <span className="text-sm text-silver">Gratis, na een korte controle online</span>
            </span>
          </Link>
          <Link href="/mijn-events" className="flex items-center gap-4 rounded-lg border border-line bg-surface p-5 hover:border-lime">
            <UsersIcon className="size-7 text-lime" />
            <span>
              <span className="block text-lg font-semibold">Mijn events</span>
              <span className="text-sm text-silver">{profile.role === "user" ? "Status van je inzendingen" : "Inzendingen en organisatorprofiel"}</span>
            </span>
          </Link>
          {profile.role === "admin" && (
            <Link href="/admin" className="flex items-center gap-4 rounded-lg border border-lime/50 bg-surface p-5 hover:border-lime sm:col-span-2">
              <ShieldIcon className="size-7 text-lime" />
              <span>
                <span className="block text-lg font-semibold">Beheer</span>
                <span className="text-sm text-silver">Inzendingen keuren, events, organisatoren, gebruikers en statistieken</span>
              </span>
            </Link>
          )}
        </div>
        {profile.role === "user" && (
          <p className="mt-3 text-sm text-silver">
            Organiseer je zelf events? <TextLink href="/organisator-worden">Word organisator</TextLink> en krijg een eigen pagina.
          </p>
        )}
      </section>

      <section className="rounded-lg border border-line bg-surface p-6">
        <h2 className="text-xl font-semibold tracking-tight">Profiel</h2>
        <form
          onSubmit={save}
          onChange={() => profileMsg?.tone === "success" && setProfileMsg(null)}
          className="mt-5 flex flex-col gap-5"
        >
          <Field id="name" name="name" label="Naam" defaultValue={profile.display_name ?? ""} maxLength={60} autoComplete="nickname" />
          <Field id="city" name="city" label="Woonplaats" defaultValue={profile.city ?? ""} maxLength={60} hint="Optioneel. Later tonen we events in jouw buurt eerst." />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <SubmitButton pending={pending} className="sm:w-auto">
              {justSaved ? (
                <>
                  <CheckIcon /> Opgeslagen
                </>
              ) : (
                "Opslaan"
              )}
            </SubmitButton>
            {profileMsg && (
              <p role={profileMsg.tone === "error" ? "alert" : "status"} className={profileMsg.tone === "error" ? "text-sm text-danger" : "flex items-center gap-2 text-sm text-lime"}>
                {profileMsg.tone === "success" && <CheckIcon className="size-4" />}
                {profileMsg.text}
              </p>
            )}
          </div>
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
