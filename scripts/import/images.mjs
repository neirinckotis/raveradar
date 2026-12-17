// Copies an event image from the organizer's site into our own storage (bucket "media",
// folder imports/), so the site does not depend on (or hotlink) the organizer's server and
// the images go through the normal image optimizer. Returns the new public URL; the original URL
// when copying fails (the site then shows it directly); null when robots.txt forbids it.
import { createHash } from "node:crypto";
import { USER_AGENT, allowedByRobots } from "./scrape.mjs";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" };
const MAX_BYTES = 5 * 1024 * 1024;

export function isOwnImage(url, supabaseUrl) {
  return typeof url === "string" && url.startsWith(`${supabaseUrl}/storage/v1/object/public/`);
}

export async function mirrorImage(url, { supabaseUrl, key }) {
  if (!url || isOwnImage(url, supabaseUrl)) return url ?? null;
  const name = createHash("sha1").update(url).digest("hex").slice(0, 24);
  try {
    if (!(await allowedByRobots(url))) return null; // robots.txt applies to images too
    const keep = url;
    const res = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "image/avif,image/webp,image/jpeg,image/png,*/*;q=0.5" }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) return keep;
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    const ext = TYPES[type];
    if (!ext) return keep;
    const body = Buffer.from(await res.arrayBuffer());
    if (body.length === 0 || body.length > MAX_BYTES) return keep;
    const path = `imports/${name}.${ext}`;
    const headers = { apikey: key, "content-type": type, "x-upsert": "true", "cache-control": "max-age=31536000" };
    if (key.startsWith("eyJ")) headers.authorization = `Bearer ${key}`;
    const up = await fetch(`${supabaseUrl}/storage/v1/object/media/${path}`, { method: "POST", headers, body });
    if (!up.ok) {
      console.log(`  afbeelding opslaan mislukt (${up.status}): ${(await up.text()).slice(0, 200)}`);
      return keep;
    }
    return `${supabaseUrl}/storage/v1/object/public/media/${path}`;
  } catch {
    return url;
  }
}
