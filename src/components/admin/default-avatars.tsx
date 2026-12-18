"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { buttonClasses } from "@/components/ui/button";
import { defaultConfigFor } from "@/lib/avatar/catalog";
import { avatarToBlob, uploadAvatar } from "@/lib/avatar/export";
import { saveAvatar } from "@/lib/actions/avatar";

/**
 * Makes the automatic avatar for every DJ that has no photo and no avatar yet.
 * Runs in the admin's browser (drawing + upload), one DJ at a time.
 * The same DJ always gets the same default (seeded on the slug).
 */
export function DefaultAvatars({ djs }: { djs: { id: string; slug: string }[] }) {
  const router = useRouter();
  const [done, setDone] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setRunning(true);
    setError(null);
    let n = 0;
    for (const dj of djs) {
      try {
        const config = defaultConfigFor(dj.slug);
        const url = await uploadAvatar(dj.id, await avatarToBlob(config));
        const result = await saveAvatar({ artistId: dj.id, config, imageUrl: url, kind: "default" });
        if (result.error) throw new Error(result.error);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Er ging iets mis.");
        break;
      }
      setDone(++n);
    }
    setRunning(false);
    router.refresh();
  }

  if (!djs.length) return <p className="text-sm text-silver">Elke DJ zonder foto heeft al een avatar.</p>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className={buttonClasses({ size: "sm" })} disabled={running} onClick={run}>
        {running ? `Bezig: ${done} van ${djs.length}` : `Standaard-avatar maken voor ${djs.length} DJ's zonder foto`}
      </button>
      <span className="text-sm text-silver">Foto&apos;s en bestaande avatars blijven onaangeroerd.</span>
      {error && <span className="text-sm text-danger">{error}</span>}
    </div>
  );
}
