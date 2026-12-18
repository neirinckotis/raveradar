import type { WallpaperArtist } from "./types";

/** Minutes since 12:00 (noon), so a night runs in order: 22:00 < 23:30 < 01:00 < 06:00. */
function nightMinutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  const min = h * 60 + m;
  return (min - 12 * 60 + 24 * 60) % (24 * 60);
}

/**
 * Line-up in the order it should be printed. With a timetable: by set time (through midnight),
 * DJ's without a time keep their running order at the end. Without one: the running order.
 */
export function orderLineup(artists: WallpaperArtist[]): WallpaperArtist[] {
  const withTime = artists.filter((a) => a.start);
  if (!withTime.length) return artists;
  const sorted = withTime
    .map((a, i) => ({ a, i }))
    .sort((x, y) => nightMinutes(x.a.start!) - nightMinutes(y.a.start!) || x.i - y.i)
    .map(({ a }) => a);
  return [...sorted, ...artists.filter((a) => !a.start)];
}

export function hasTimetable(artists: WallpaperArtist[]) {
  return artists.some((a) => a.start);
}

/** Short fingerprint of the line-up + times, to notice when the timetable changed after a download. */
export function lineupFingerprint(artists: WallpaperArtist[], startsAt: string) {
  const s = startsAt + "|" + artists.map((a) => `${a.name}@${a.start ?? ""}-${a.end ?? ""}`).join(";");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** Readable link without https:// for under the QR code. */
export function shortUrl(url: string) {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}
