"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { buttonClasses } from "@/components/ui/button";
import { LogoLoader } from "@/components/ui/logo-loader";
import { CheckIcon, DownloadIcon, InfoIcon, QrIcon, RefreshIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { getBrowserClient } from "@/lib/supabase/client";
import { SITE_URL, isSupabaseConfigured } from "@/lib/supabase/config";
import { hasTimetable, lineupFingerprint, shortUrl } from "@/lib/wallpaper/data";
import { fetchLatestEvent, type WallpaperEvent } from "@/lib/wallpaper/event";
import { WALLPAPER_FORMATS, clampSize, guessFormat } from "@/lib/wallpaper/formats";
import { BRAND_FONT_FALLBACK, loadWallpaperAssets, renderWallpaper, type WallpaperAssets } from "@/lib/wallpaper/render";
import { WALLPAPER_TEMPLATES, getTemplate } from "@/lib/wallpaper/templates";
import type { WallpaperData, WallpaperSize } from "@/lib/wallpaper/types";
import { LockScreenOverlay } from "./lock-screen-overlay";

type Profile =
  | { state: "loading" }
  | { state: "guest" }
  /** Logged in, but the public-profile columns don't exist yet (SQL not run) or could not be read. */
  | { state: "unavailable"; displayName?: string }
  | { state: "ready"; username: string; displayName?: string; isPublic: boolean };

type Rendered = { blob: Blob; key: string };

const PREVIEW_WIDTH = 720;
const STORAGE_PREFIX = "ravesbe:wallpaper:";

/** Brand font as loaded by next/font (its generated family name), ready for canvas. */
async function brandFont(): Promise<string> {
  const css = getComputedStyle(document.documentElement).getPropertyValue("--font-space-grotesk").trim();
  const family = css || BRAND_FONT_FALLBACK;
  try {
    await Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(`${w} 40px ${family}`, "RavesBE 0123")));
  } catch {
    // The fallback font is fine; the wallpaper still renders.
  }
  return family;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    // PNG = lossless: sharp text and a QR code without compression artefacts.
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("export"))), "image/png"),
  );
}

function isTouchDevice() {
  return typeof navigator !== "undefined" && (navigator.maxTouchPoints > 0 || /android|iphone|ipad/i.test(navigator.userAgent));
}

export function WallpaperEditor({ initialEvent }: { initialEvent: WallpaperEvent }) {
  const auth = useAuth();
  const [event, setEvent] = useState(initialEvent);
  const [refreshing, setRefreshing] = useState(isSupabaseConfigured);
  const [refreshError, setRefreshError] = useState(false);
  const [changedSinceDownload, setChangedSinceDownload] = useState(false);

  const [templateId, setTemplateId] = useState(WALLPAPER_TEMPLATES[0].id);
  const [formatId, setFormatId] = useState("iphone");
  const [custom, setCustom] = useState({ width: "1290", height: "2796" });
  const timetableAvailable = hasTimetable(event.artists);
  const [timesWanted, setTimesWanted] = useState(true);
  const showTimes = timetableAvailable && timesWanted;
  const [qrChoice, setQrChoice] = useState<"profiel" | "event">("profiel");
  const [showLockScreen, setShowLockScreen] = useState(true);

  const [loadedProfile, setProfile] = useState<Profile>({ state: "loading" });
  const [publishing, setPublishing] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [family, setFamily] = useState<string | null>(null);
  const [loadedAssets, setAssets] = useState<{ key: string; assets: WallpaperAssets } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const [exporting, setExporting] = useState(false);
  const [downloadMsg, setDownloadMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);

  const template = getTemplate(templateId);
  const size: WallpaperSize = useMemo(() => {
    if (formatId === "eigen") return clampSize(Number(custom.width), Number(custom.height));
    const f = WALLPAPER_FORMATS.find((x) => x.id === formatId) ?? WALLPAPER_FORMATS[0];
    return { width: f.width, height: f.height };
  }, [formatId, custom]);

  // Start on the format of this phone (only known in the browser).
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setFormatId(guessFormat(navigator.userAgent)), []);

  // Latest line-up + set times straight from the database (the page itself may be a few minutes old).
  const load = useCallback(async () => {
    const client = getBrowserClient();
    if (!client) return;
    const latest = await fetchLatestEvent(client, initialEvent.slug, initialEvent.city);
    setRefreshing(false);
    setRefreshError(!latest);
    if (latest?.artists.length) setEvent(latest);
  }, [initialEvent.slug, initialEvent.city]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set after the fetch
    void load();
  }, [load]);
  function refresh() {
    setRefreshing(true);
    setRefreshError(false);
    void load();
  }

  const fingerprint = lineupFingerprint(event.artists, event.startsAt);
  useEffect(() => {
    if (refreshing) return;
    try {
      const last = localStorage.getItem(STORAGE_PREFIX + event.slug);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setChangedSinceDownload(Boolean(last && last !== fingerprint));
    } catch {
      // Private mode without storage: no reminder, no problem.
    }
  }, [refreshing, fingerprint, event.slug]);

  // Profile for the personal QR code.
  const userId = auth.status === "in" ? auth.userId : null;
  const profile: Profile = auth.status === "out" || (auth.status === "in" && !isSupabaseConfigured) ? { state: "guest" } : loadedProfile;
  useEffect(() => {
    const client = getBrowserClient();
    if (!userId || !client) return;
    let live = true;
    void client
      .from("profiles")
      .select("display_name, username, is_public")
      .eq("id", userId)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (!live) return;
        if (error || !data?.username) {
          // Before the public-profile SQL has run: still show the name, QR goes to the event.
          const { data: p } = await client.from("profiles").select("display_name").eq("id", userId).maybeSingle();
          if (live) setProfile({ state: "unavailable", displayName: p?.display_name ?? undefined });
          return;
        }
        setProfile({ state: "ready", username: data.username, displayName: data.display_name ?? undefined, isPublic: data.is_public });
      });
    return () => {
      live = false;
    };
  }, [userId]);

  async function makePublic() {
    if (profile.state !== "ready" || !userId) return;
    const client = getBrowserClient();
    if (!client) return;
    setPublishing(true);
    setProfileError(null);
    const { error } = await client.from("profiles").update({ is_public: true }).eq("id", userId);
    setPublishing(false);
    if (error) return setProfileError("Je profiel openbaar maken lukte niet. Probeer het opnieuw.");
    setProfile({ ...profile, isPublic: true });
    setQrChoice("profiel");
  }

  const personal = profile.state === "ready" && profile.isPublic && qrChoice === "profiel";
  const userName = personal && profile.state === "ready" ? profile.displayName || `@${profile.username}` : undefined;
  const qrUrl = personal ? `${SITE_URL}/profiel/${profile.username}` : `${SITE_URL}/events/${event.slug}`;
  const data: WallpaperData = useMemo(
    () => ({
      eventName: event.name,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      venue: event.venue,
      city: event.city,
      organizer: event.organizer,
      coverUrl: event.coverUrl,
      artists: event.artists,
      showTimes,
      qrUrl,
      qrLabel: shortUrl(qrUrl),
      qrPersonal: personal,
      userName,
    }),
    [event, showTimes, qrUrl, personal, userName],
  );

  // Font + pictures (poster, template background) before drawing.
  useEffect(() => {
    let live = true;
    void brandFont().then((f) => live && setFamily(f));
    return () => {
      live = false;
    };
  }, []);
  // Only reload pictures when the template or the poster changes.
  const assetsKey = `${template.id}|${data.coverUrl ?? ""}`;
  useEffect(() => {
    let live = true;
    void loadWallpaperAssets(template, data).then((assets) => live && setAssets({ key: assetsKey, assets }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetsKey]);
  const assets = loadedAssets?.key === assetsKey ? loadedAssets.assets : null;

  const ready = Boolean(family && assets);
  const renderKey = JSON.stringify([template.id, size, data]);

  // Live preview (smaller, same template and proportions), then the full-size PNG in the background,
  // so "Download" works instantly (iPhones only allow the share sheet right after a tap).
  useEffect(() => {
    if (!ready || !previewRef.current) return;
    setRenderError(null);
    const preview = previewRef.current;
    const previewSize = { width: PREVIEW_WIDTH, height: Math.round((PREVIEW_WIDTH * size.height) / size.width) };
    let cancelled = false;
    const frame = requestAnimationFrame(() => {
      try {
        renderWallpaper(preview, template, data, previewSize, { family: family!, assets: assets! });
      } catch {
        setRenderError("De preview kon niet getekend worden. Vernieuw de pagina.");
      }
    });
    setRendered((r) => (r?.key === renderKey ? r : null));
    const timer = setTimeout(async () => {
      try {
        const full = document.createElement("canvas");
        renderWallpaper(full, template, data, size, { family: family!, assets: assets! });
        const blob = await canvasToBlob(full);
        full.width = full.height = 0;
        if (!cancelled) setRendered({ blob, key: renderKey });
      } catch {
        if (!cancelled) setRenderError("Je wallpaper kon niet gemaakt worden. Probeer een kleiner formaat of een andere browser.");
      }
    }, 350);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [ready, renderKey, template, data, size, family, assets]);

  const fileName = `raves-be-wallpaper-${event.slug}-${size.width}x${size.height}.png`.slice(0, 120);

  async function download() {
    setDownloadMsg(null);
    let blob = rendered?.key === renderKey ? rendered.blob : null;
    if (!blob) {
      setExporting(true);
      try {
        const full = document.createElement("canvas");
        renderWallpaper(full, template, data, size, { family: family!, assets: assets! });
        blob = await canvasToBlob(full);
      } catch {
        setExporting(false);
        return setDownloadMsg({ tone: "error", text: "Downloaden lukte niet. Probeer het opnieuw of kies een kleiner formaat." });
      }
      setExporting(false);
    }
    const file = new File([blob], fileName, { type: "image/png" });
    let saved = false;
    // Phones: the share sheet has "Bewaar afbeelding" (iPhone) / "Opslaan in Galerij" (Android).
    if (isTouchDevice() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `${event.name} wallpaper` });
        saved = true;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    if (!saved) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    }
    try {
      localStorage.setItem(STORAGE_PREFIX + event.slug, fingerprint);
    } catch {
      // ignore
    }
    setChangedSinceDownload(false);
    setDownloadMsg({ tone: "ok", text: "Je wallpaper is klaar. Stel hem nu in via je telefoon (zie hieronder)." });
  }

  const formatHint = formatId === "eigen" ? `${size.width} × ${size.height}` : WALLPAPER_FORMATS.find((f) => f.id === formatId)?.hint;
  const android = formatId === "android";
  const busy = exporting || (!rendered && ready && !renderError);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-12">
      {/* Preview in a phone frame with real proportions */}
      <div className="flex flex-col items-center gap-3 lg:sticky lg:top-8 lg:self-start">
        <div
          className="relative w-full max-w-[300px] overflow-hidden rounded-[2.6rem] border-[6px] border-[#26262f] bg-midnight shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] sm:max-w-[340px]"
          style={{ aspectRatio: `${size.width} / ${size.height}` }}
        >
          <canvas ref={previewRef} aria-label={`Preview van je wallpaper voor ${event.name}`} role="img" className="block size-full" />
          {!ready && (
            <div className="absolute inset-0 grid place-items-center">
              <LogoLoader size={28} label="Wallpaper wordt gemaakt" />
            </div>
          )}
          {showLockScreen && ready && <LockScreenOverlay android={android} safeArea={template.safeArea} />}
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-silver">
          <input type="checkbox" checked={showLockScreen} onChange={(e) => setShowLockScreen(e.target.checked)} className="size-4 accent-lime" />
          Toon klok en knoppen van het vergrendelscherm
        </label>
        <p className="text-center text-xs text-silver">Klok en knoppen zijn enkel een voorbeeld en staan niet op je download.</p>
      </div>

      <div className="flex flex-col gap-7">
        {changedSinceDownload && (
          <p role="status" className="flex items-start gap-2 rounded-md border border-lime/50 bg-lime/10 p-3 text-sm text-white">
            <RefreshIcon className="mt-0.5 size-4 shrink-0 text-lime" />
            De line-up of timetable is aangepast sinds je vorige download. Download je wallpaper opnieuw voor de nieuwste versie.
          </p>
        )}

        <Field label="Ontwerp">
          <div className="grid grid-cols-2 gap-2">
            {WALLPAPER_TEMPLATES.map((t) => (
              <Choice key={t.id} active={t.id === templateId} onClick={() => setTemplateId(t.id)} title={t.name} hint={t.description} />
            ))}
          </div>
        </Field>

        <Field label="Formaat" hint={formatHint}>
          <div className="flex flex-wrap gap-2">
            {[...WALLPAPER_FORMATS, { id: "eigen", label: "Eigen formaat" }].map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={formatId === f.id}
                onClick={() => setFormatId(f.id)}
                className={cn(
                  "h-10 rounded-full border px-4 text-sm font-medium transition-colors",
                  formatId === f.id ? "border-lime bg-lime text-midnight" : "border-line-strong text-white hover:border-silver",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          {formatId === "eigen" && (
            <div className="mt-3 flex items-center gap-2 text-sm">
              <SizeInput label="Breedte" value={custom.width} onChange={(width) => setCustom((c) => ({ ...c, width }))} />
              <span className="text-silver">×</span>
              <SizeInput label="Hoogte" value={custom.height} onChange={(height) => setCustom((c) => ({ ...c, height }))} />
              <span className="text-silver">pixels</span>
            </div>
          )}
        </Field>

        <Field label="Inhoud">
          {timetableAvailable ? (
            <label className="flex cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" checked={timesWanted} onChange={(e) => setTimesWanted(e.target.checked)} className="size-5 accent-lime" />
              Speeluren tonen (timetable)
            </label>
          ) : (
            <p className="flex items-start gap-2 text-sm text-silver">
              <InfoIcon className="mt-0.5 size-4 shrink-0" />
              Er is nog geen timetable bekend. Je wallpaper toont de bevestigde line-up. Komen de speeluren later, dan kan je hier opnieuw downloaden.
            </p>
          )}
          <p className="mt-2 flex items-center gap-2 text-sm text-silver">
            {refreshing ? (
              <>
                <LogoLoader size={12} label="" /> Nieuwste line-up ophalen…
              </>
            ) : refreshError ? (
              <>Kon de nieuwste line-up niet ophalen; je ziet de gegevens van de eventpagina.</>
            ) : (
              <>
                <CheckIcon className="size-4 text-lime" /> {event.artists.length} {event.artists.length === 1 ? "DJ" : "DJ's"}, nieuwste gegevens
              </>
            )}
            {!refreshing && (
              <button type="button" onClick={() => void refresh()} className="ml-1 text-white underline-offset-2 hover:text-lime hover:underline">
                Vernieuwen
              </button>
            )}
          </p>
        </Field>

        <Field label="QR-code">
          <QrSettings
            profile={profile}
            qrChoice={qrChoice}
            setQrChoice={setQrChoice}
            makePublic={makePublic}
            publishing={publishing}
            error={profileError}
            eventSlug={event.slug}
            qrLabel={shortUrl(qrUrl)}
          />
        </Field>

        <div className="flex flex-col gap-3 border-t border-line pt-6">
          {renderError && (
            <p role="alert" className="text-sm text-danger">
              {renderError}
            </p>
          )}
          <button
            type="button"
            onClick={download}
            disabled={!ready || exporting || Boolean(renderError)}
            className={buttonClasses({ size: "lg", className: "w-full sm:w-auto" })}
          >
            {busy ? <LogoLoader size={16} label="" tone="current" /> : <DownloadIcon />} Download Wallpaper
          </button>
          <p className="text-sm text-silver">
            PNG van {size.width} × {size.height} pixels, zonder kwaliteitsverlies.
          </p>
          {downloadMsg && (
            <p role={downloadMsg.tone === "error" ? "alert" : "status"} className={downloadMsg.tone === "error" ? "text-sm text-danger" : "flex items-center gap-2 text-sm text-lime"}>
              {downloadMsg.tone === "ok" && <CheckIcon className="size-4" />}
              {downloadMsg.text}
            </p>
          )}
        </div>

        <section className="rounded-lg border border-line bg-surface p-5 text-sm leading-relaxed text-silver">
          <h2 className="mb-2 text-base font-semibold text-white">Zo stel je hem in als achtergrond</h2>
          <p className="mb-3">Een website kan je achtergrond niet zelf veranderen; dat bevestig je zelf op je telefoon.</p>
          <p>
            <span className="font-medium text-white">iPhone:</span> tik op Download Wallpaper en kies <em>Bewaar afbeelding</em>. Open Foto&apos;s, kies de
            wallpaper, tik op het deelicoon en dan op <em>Gebruik als achtergrond</em>.
          </p>
          <p className="mt-2">
            <span className="font-medium text-white">Android:</span> sla de afbeelding op en open ze in Galerij of Google Foto&apos;s. Tik op ⋮ en kies{" "}
            <em>Instellen als achtergrond</em> (vergrendelscherm).
          </p>
        </section>
      </div>
    </div>
  );
}

function QrSettings({
  profile,
  qrChoice,
  setQrChoice,
  makePublic,
  publishing,
  error,
  eventSlug,
  qrLabel,
}: {
  profile: Profile;
  qrChoice: "profiel" | "event";
  setQrChoice: (v: "profiel" | "event") => void;
  makePublic: () => void;
  publishing: boolean;
  error: string | null;
  eventSlug: string;
  qrLabel: string;
}) {
  if (profile.state === "loading") return <LogoLoader size={14} label="Profiel laden" />;
  if (profile.state === "guest")
    return (
      <div className="flex flex-col gap-2 text-sm text-silver">
        <p>
          De QR-code op je wallpaper gaat nu naar dit event: <span className="text-white">{qrLabel}</span>
        </p>
        <p>
          Wil je een persoonlijke QR-code naar je eigen Raves.be-profiel?{" "}
          <Link href={`/inloggen?volgende=/events/${eventSlug}/wallpaper`} className="font-medium text-lime hover:underline">
            Log in
          </Link>{" "}
          of{" "}
          <Link href="/registreren" className="font-medium text-lime hover:underline">
            maak gratis een account
          </Link>
          .
        </p>
      </div>
    );
  if (profile.state === "unavailable")
    return (
      <p className="text-sm text-silver">
        Persoonlijke QR-codes zijn binnenkort beschikbaar. De QR-code gaat nu naar dit event: <span className="text-white">{qrLabel}</span>
      </p>
    );
  if (!profile.isPublic)
    return (
      <div className="flex flex-col gap-3 text-sm text-silver">
        <p>
          Je persoonlijke QR-code gaat naar je openbare profiel <span className="text-white">raves.be/profiel/{profile.username}</span>. Je profiel is nu{" "}
          <span className="text-white">privé</span>, dus de QR-code gaat voorlopig naar dit event.
        </p>
        <p>Openbaar betekent: iedereen met de link ziet je naam, profielfoto en de DJ&apos;s die je volgt. Nooit je e-mailadres.</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={makePublic} disabled={publishing} className={buttonClasses({ variant: "outline", size: "sm" })}>
            {publishing ? <LogoLoader size={14} label="" tone="current" /> : <QrIcon />} Profiel openbaar maken
          </button>
          <Link href="/account" className="text-silver hover:text-white">
            Gebruikersnaam wijzigen
          </Link>
        </div>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </div>
    );
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <Choice active={qrChoice === "profiel"} onClick={() => setQrChoice("profiel")} title="Mijn profiel" hint={`raves.be/profiel/${profile.username}`} />
        <Choice active={qrChoice === "event"} onClick={() => setQrChoice("event")} title="Dit event" hint="Link naar de eventpagina" />
      </div>
      <p className="text-sm text-silver">
        Wie de code scant, komt op <span className="text-white">{qrLabel}</span>.{" "}
        {qrChoice === "profiel" && (
          <Link href={`/profiel/${profile.username}`} className="text-silver underline-offset-2 hover:text-lime hover:underline">
            Bekijk je profiel
          </Link>
        )}
      </p>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-silver">{label}</h2>
        {hint && <span className="truncate text-xs text-silver">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Choice({ active, onClick, title, hint }: { active: boolean; onClick: () => void; title: string; hint: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex min-w-0 flex-col items-start rounded-lg border p-3 text-left transition-colors",
        active ? "border-lime bg-lime/10" : "border-line-strong hover:border-silver",
      )}
    >
      <span className={cn("font-semibold", active && "text-lime")}>{title}</span>
      <span className="w-full truncate text-xs text-silver">{hint}</span>
    </button>
  );
}

function SizeInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="sr-only">{label}</span>
      <input
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        aria-label={`${label} in pixels`}
        className="h-10 w-24 rounded-md border border-line-strong bg-midnight px-3 text-white tabular-nums focus:border-lime focus:outline-none"
      />
    </label>
  );
}
