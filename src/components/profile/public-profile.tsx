"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ArtistAvatar } from "@/components/artists/artist-avatar";
import { buttonClasses } from "@/components/ui/button";
import { PageLoader } from "@/components/ui/logo-loader";
import { getBrowserClient } from "@/lib/supabase/client";
import { FriendButton } from "./friend-button";

type PublicProfileData = {
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  member_since: string;
  artists: { slug: string; name: string; photo_url: string | null }[];
};

const monthYear = new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "Europe/Brussels" });

/**
 * raves.be/profiel/<naam>: where the QR code on a Rave Wallpaper leads. Only shows something when
 * the owner made the profile public; a private and an unknown profile look exactly the same.
 */
export function PublicProfile({ params }: { params: Promise<{ naam: string }> }) {
  const { naam } = use(params);
  const [state, setState] = useState<{ status: "loading" } | { status: "hidden" } | { status: "error" } | { status: "ok"; profile: PublicProfileData }>({
    status: "loading",
  });

  const client = getBrowserClient();
  useEffect(() => {
    if (!client) return;
    let live = true;
    void client.rpc("get_public_profile", { p_username: decodeURIComponent(naam ?? "") }).then(({ data, error }) => {
      if (!live) return;
      if (error && error.code !== "PGRST202") return setState({ status: "error" });
      setState(data ? { status: "ok", profile: data as PublicProfileData } : { status: "hidden" });
    });
    return () => {
      live = false;
    };
  }, [client, naam]);

  if (!client) return null;
  if (state.status === "loading") return <PageLoader minHeight="40vh" />;
  if (state.status !== "ok")
    return (
      <div className="flex flex-col items-start gap-4">
        <h1 className="text-4xl font-bold tracking-tight">{state.status === "error" ? "Even geen verbinding" : "Dit profiel is niet openbaar"}</h1>
        <p className="text-silver">
          {state.status === "error"
            ? "Het profiel kon niet geladen worden. Probeer het zo meteen opnieuw."
            : "Deze raver heeft het profiel (nog) niet openbaar gemaakt, of de link klopt niet."}
        </p>
        <Link href="/" className={buttonClasses()}>
          Ontdek alle raves in België
        </Link>
      </div>
    );

  const p = state.profile;
  const name = p.display_name || `@${p.username}`;
  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <ArtistAvatar name={name} photoUrl={p.avatar_url ?? undefined} className="size-24 text-3xl" />
        <div className="min-w-0">
          <h1 className="truncate text-4xl font-bold tracking-tight sm:text-5xl">{name}</h1>
          <p className="mt-1 text-silver">
            @{p.username} · Raver sinds {monthYear.format(new Date(p.member_since))}
          </p>
          <div className="mt-4">
            <FriendButton username={p.username} />
          </div>
        </div>
      </header>

      <section>
        <h2 className="mb-4 text-2xl font-bold tracking-tight">Gevolgde DJ&apos;s</h2>
        {p.artists.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {p.artists.map((a) => (
              <li key={a.slug}>
                <Link href={`/djs/${a.slug}`} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3 hover:border-lime">
                  <ArtistAvatar name={a.name} photoUrl={a.photo_url ?? undefined} className="size-11 text-sm" />
                  <span className="truncate font-semibold">{a.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-silver">Nog geen DJ&apos;s gevolgd.</p>
        )}
      </section>

      <div className="rounded-lg border border-line bg-surface p-5">
        <p className="font-semibold">Ook je eigen Rave Wallpaper?</p>
        <p className="mt-1 text-sm text-silver">Open een event met line-up op Raves.be en tik op Create my Rave Wallpaper.</p>
        <Link href="/" className={buttonClasses({ variant: "outline", className: "mt-4" })}>
          Naar alle raves
        </Link>
      </div>
    </div>
  );
}
