"use client";

import { useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { mediaUrl } from "@/lib/supabase/config";
import { buttonClasses } from "@/components/ui/button";
import { LogoLoader } from "@/components/ui/logo-loader";
import { cn } from "@/lib/cn";
import { CircleCropper } from "./circle-cropper";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];

/**
 * Uploads an image to the "media" bucket under `folder` and keeps its public
 * URL in a hidden input called `name`, so the surrounding form sends it along.
 */
export function ImageUpload({
  name,
  folder,
  label,
  defaultUrl = "",
  error,
  hint = "JPG, PNG, WebP of AVIF, maximaal 5 MB. Gebruik enkel een foto waarvan je de rechten hebt.",
  shape = "wide",
  crop,
}: {
  name: string;
  folder: string;
  label: string;
  defaultUrl?: string;
  error?: string;
  hint?: string;
  shape?: "wide" | "square";
  /** Let the uploader place the image in the round pin/avatar before uploading. */
  crop?: "circle";
}) {
  const [url, setUrl] = useState(defaultUrl);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [cropping, setCropping] = useState<string | null>(null);

  function choose(file: File | undefined) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setMessage("Kies een foto in JPG, PNG, WebP of AVIF.");
    if (file.size > 5 * 1024 * 1024) return setMessage("Deze foto is te groot. Maximaal 5 MB.");
    if (crop) return setCropping(URL.createObjectURL(file));
    upload(file, file.type);
  }

  async function upload(file: Blob, type: string, round = false) {
    const client = getBrowserClient();
    if (!client) return;
    setBusy(true);
    setMessage(null);
    const ext = type.split("/")[1].replace("jpeg", "jpg");
    // "-rond" tells the map that the image is already placed for a circle.
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${round ? "-rond" : ""}.${ext}`;
    const { error: uploadError } = await client.storage.from("media").upload(path, file, { contentType: type, cacheControl: "31536000" });
    setBusy(false);
    if (uploadError) return setMessage("Uploaden lukte niet. Ben je nog ingelogd? Probeer opnieuw.");
    setUrl(mediaUrl(path));
  }

  const shown = message ?? error;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">
        {label} <span className="font-normal text-silver">(optioneel)</span>
      </span>
      <input type="hidden" name={name} value={url} />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-raised text-xs text-silver",
            shape === "wide" ? "aspect-[16/9] w-full sm:w-56" : "size-28",
          )}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" className={cn("size-full object-cover", crop && "rounded-full")} />
          ) : (
            "Geen foto"
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <label className={buttonClasses({ variant: "outline", className: "cursor-pointer" })}>
            {busy ? (
              <>
                <LogoLoader size={16} label="" tone="current" /> Uploaden…
              </>
            ) : url ? (
              "Andere foto"
            ) : (
              "Foto kiezen"
            )}
            <input
              type="file"
              accept={TYPES.join(",")}
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {crop && url && (
            <button type="button" onClick={() => setCropping(url)} className={buttonClasses({ variant: "outline" })}>
              Bijsnijden
            </button>
          )}
          {url && (
            <button type="button" onClick={() => setUrl("")} className={buttonClasses({ variant: "ghost" })}>
              Verwijderen
            </button>
          )}
        </div>
      </div>
      {cropping && (
        <CircleCropper
          src={cropping}
          onCancel={() => setCropping(null)}
          onDone={(png) => {
            setCropping(null);
            upload(png, "image/png", true);
          }}
        />
      )}
      {shown ? <p className="text-sm text-danger">{shown}</p> : <p className="text-xs text-silver">{hint}</p>}
    </div>
  );
}
