// Finds a logo for every club/organizer we import from, on its own website: the
// app icon it publishes for phones (apple-touch-icon) or a large favicon, else
// an <img> marked as logo. The image is copied to our storage and saved as
// organizers.logo_url (only when that is still empty, so an admin's upload wins).
// Runs after the nightly import.
//
//   SUPABASE_SECRET_KEY=… node scripts/import/logos.mjs
import { politeGet } from "./scrape.mjs";
import { mirrorImage } from "./images.mjs";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://xnhpuxfkuzzedrbayqnj.supabase.co";
const KEY = process.env.SUPABASE_SECRET_KEY || "";

async function db(path, init = {}) {
  const headers = { apikey: KEY, "content-type": "application/json", ...(init.headers ?? {}) };
  if (KEY.startsWith("eyJ")) headers.authorization = `Bearer ${KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
  const body = await res.text();
  if (!res.ok) throw new Error(`database ${res.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

const attr = (tag, name) => tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i"))?.[1];
const RASTER = /\.(png|jpe?g|webp)(\?|$)/i;

/** Logo candidates on a homepage, best first. */
export function logoCandidates(html, baseUrl) {
  const out = [];
  const abs = (href) => {
    try {
      return new URL(href, baseUrl).toString();
    } catch {
      return null;
    }
  };
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const rel = (attr(tag, "rel") ?? "").toLowerCase();
    const href = attr(tag, "href");
    if (!href || !/icon/.test(rel)) continue;
    const size = Number((attr(tag, "sizes") ?? "").split("x")[0]) || (rel.includes("apple") ? 180 : 0);
    // Small favicons look blurry on a 44px pin; SVG/ICO cannot be stored safely.
    if (size < 96 || !RASTER.test(href)) continue;
    out.push({ url: abs(href), score: (rel.includes("apple") ? 1000 : 0) + size });
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = attr(tag, "src");
    if (!src || !RASTER.test(src)) continue;
    if (!/logo/i.test(`${attr(tag, "class") ?? ""} ${attr(tag, "alt") ?? ""} ${attr(tag, "id") ?? ""} ${src}`)) continue;
    out.push({ url: abs(src), score: 100 });
  }
  return out.filter((c) => c.url).sort((a, b) => b.score - a.score).map((c) => c.url);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!KEY) {
    console.log("SUPABASE_SECRET_KEY ontbreekt, logo's overgeslagen.");
    process.exit(0);
  }
  const [sources, organizers] = await Promise.all([
    db("import_sources?select=name,url,organizer_name"),
    db("organizers?select=id,name,logo_url,website_url&logo_url=is.null"),
  ]);
  console.log(`${organizers.length} organisatoren zonder logo.`);
  for (const o of organizers) {
    const src = sources.find((s) => (s.organizer_name ?? s.name).toLowerCase() === o.name.toLowerCase());
    const site = o.website_url ?? (src ? new URL(src.url).origin + "/" : null);
    if (!site) continue;
    try {
      const page = await politeGet(site);
      if (page.status >= 400) throw new Error(`HTTP ${page.status}`);
      let saved = null;
      for (const url of logoCandidates(page.text, page.url).slice(0, 4)) {
        const mirrored = await mirrorImage(url, { supabaseUrl: SUPABASE_URL, key: KEY });
        // Only keep it when it really landed in our own storage.
        if (mirrored && mirrored.startsWith(`${SUPABASE_URL}/storage/`)) {
          saved = mirrored;
          break;
        }
      }
      const patch = { ...(saved ? { logo_url: saved } : {}), ...(!o.website_url ? { website_url: new URL(page.url).origin + "/" } : {}) };
      if (Object.keys(patch).length) await db(`organizers?id=eq.${o.id}`, { method: "PATCH", headers: { prefer: "return=minimal" }, body: JSON.stringify(patch) });
      console.log(`  ${o.name}: ${saved ? `logo ${saved}` : "geen bruikbaar logo gevonden"}`);
    } catch (e) {
      console.log(`  ${o.name}: ${e.message}`);
    }
  }
}
