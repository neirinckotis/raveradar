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
import { CheckIcon, HeadphonesIcon, HeartIcon, LogoutIcon, PencilIcon, PlusIcon, ShieldIcon, UsersIcon } from "@/components/ui/icons";
import { useAuth } from "./auth-provider";
import { FormMessage, TextLink } from "./ui";
import { ProfileSettings } from "@/components/profile/profile-settings";
import { Friends } from "@/components/profile/friends";

type Profile = { display_name: string | null; avatar_url: string | null; role: "user" | "organizer" | "admin" };

const ROLE_LABEL = { user: "Raver", organizer: "Organisator", admin: "Beheerder" } as const;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

export function AccountPanel() {
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const saved = useFavoriteIds();
  const followed = useFollowedIds();
  const [loadedProfile, setProfile] = useState<Profile | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(
    params.get("wachtwoord") === "ok" ? { tone: "success", text: "Je nieuwe wachtwoord is opgeslagen." } : null,
  );
  // Feedback shown right next to the button that was used.
  const [nameMsg, setNameMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [photoMsg, setPhotoMsg] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(savedTimer.current), []);
  const userId = auth.status === "in" ? auth.userId : null;

  useEffect(() => {
    if (!userId) return;
    const client = getBrowserClient();
    client
      ?.from("profiles")
      .select("display_name, avatar_url, role")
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

  if (auth.status !== "in" || !loadedProfile) {
    return (
      <div className="flex flex-col gap-4">
        {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
        <PageLoader minHeight="40vh" />
      </div>
    );
  }
  const { userId: uid, email } = auth;
  // "Bekijk als gebruiker": show the account page exactly as a normal raver sees it.
  const profile: Profile = auth.viewingAsUser ? { ...loadedProfile, role: "user" } : loadedProfile;

  async function saveName(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const display_name = draftName.trim().slice(0, 60) || null;
    if (display_name === (profile?.display_name ?? null)) return setEditingName(false);
    const client = getBrowserClient();
    if (!client) return;
    setPending(true);
    setNameMsg(null);
    const { error } = await client.from("profiles").update({ display_name }).eq("id", uid);
    setPending(false);
    if (error) return setNameMsg({ tone: "error", text: "Opslaan lukte niet. Probeer het opnieuw." });
    setProfile((p) => (p ? { ...p, display_name } : p));
    setEditingName(false);
    setNameMsg({ tone: "success", text: "Je naam is aangepast." });
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setNameMsg(null), 2500);
  }

  function startEditing() {
    setDraftName(profile?.display_name ?? "");
    setNameMsg(null);
    setEditingName(true);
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
          {editingName ? (
            <form onSubmit={saveName} className="flex flex-wrap items-center gap-2">
              <label htmlFor="display-name" className="sr-only">
                Naam
              </label>
              <input
                id="display-name"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && setEditingName(false)}
                maxLength={60}
                autoComplete="nickname"
                autoFocus
                placeholder="Jouw naam"
                className="h-11 min-w-0 basis-full rounded-md sm:basis-0 sm:flex-1 border border-line-strong bg-midnight px-3 text-xl font-bold tracking-tight text-white placeholder:text-silver/70 focus:border-lime focus:outline-none"
              />
              <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses({ size: "sm" })}>
                {pending ? <LogoLoader size={14} label="" tone="current" /> : <CheckIcon className="size-4" />} Opslaan
              </button>
              <button type="button" onClick={() => setEditingName(false)} className={buttonClasses({ variant: "ghost", size: "sm" })}>
                Annuleren
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <p className="truncate text-2xl font-bold tracking-tight">{name}</p>
              <button
                type="button"
                onClick={startEditing}
                aria-label="Naam wijzigen"
                title="Naam wijzigen"
                className="grid size-8 shrink-0 place-items-center rounded-full text-silver hover:bg-line hover:text-lime"
              >
                <PencilIcon className="size-4" />
              </button>
            </div>
          )}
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
        {nameMsg && (
          <p role={nameMsg.tone === "error" ? "alert" : "status"} className={nameMsg.tone === "error" ? "mt-4 text-sm text-danger" : "mt-4 flex items-center gap-2 text-sm text-lime"}>
            {nameMsg.tone === "success" && <CheckIcon className="size-4" />}
            {nameMsg.text}
          </p>
        )}
        {photoMsg && (
          <div className="mt-5">
            <FormMessage tone={photoMsg.tone}>{photoMsg.text}</FormMessage>
          </div>
        )}
      </section>

      <ProfileSettings userId={uid} />

      <Friends />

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
              <span className="text-sm text-silver">Voor goedgekeurde organisatoren</span>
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

      <section className="flex flex-col gap-3 text-sm text-silver sm:flex-row sm:items-center sm:justify-between">
        <TextLink href="/wachtwoord-vergeten">Wachtwoord wijzigen</TextLink>
        <button type="button" onClick={logout} className={buttonClasses({ variant: "outline" })}>
          <LogoutIcon /> Uitloggen
        </button>
      </section>
    </div>
  );
}
