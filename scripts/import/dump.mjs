// Temporary: prints raw data for writing site readers.
import { USER_AGENT } from "./scrape.mjs";
const get = async (u) => { const r = await fetch(u, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/json" }, redirect: "follow" }); return { s: r.status, u: r.url, t: await r.text(), ct: r.headers.get("content-type") }; };
const urls = (process.env.DUMP_URLS ?? "").split(/\s+/).filter(Boolean);
for (const u of urls) {
  try {
    const r = await get(u);
    const t = r.t;
    const scripts = [...t.matchAll(/<script[^>]*(?:ld\+json|__NEXT_DATA__|application\/json)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[0].slice(0, 200) + " … len " + m[1].length);
    const links = [...new Set([...t.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))].filter((h) => !/\.(css|js|png|svg|ico|woff2?)/.test(h)).slice(0, 120);
    const body = t.replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    console.log(`=== ${u} -> ${r.u} [${r.s} ${r.ct}] len ${t.length}\nSCRIPTS: ${scripts.join(" ;; ")}\nLINKS: ${links.join(" ")}\nTEXT: ${body.slice(0, 3000)}\nHTMLHEAD: ${t.slice(0, 1500).replace(/\s+/g, " ")}\n`);
  } catch (e) { console.log(`=== ${u} FOUT ${e.message}`); }
}
// Next.js data: find event-like arrays and category values.
for (const u of (process.env.DUMP_URLS ?? "").split(/\s+/).filter((x) => /kalender|calendar/.test(x))) {
  const t = (await get(u)).t;
  const m = t.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) { console.log(`NEXT ${u}: geen`); continue; }
  const data = JSON.parse(m[1]);
  const found = [];
  const walk = (v, path) => {
    if (Array.isArray(v)) {
      if (v.length > 2 && v.every((x) => x && typeof x === "object" && !Array.isArray(x)) && JSON.stringify(v[0]).match(/date|slug/i)) found.push([path, v]);
      v.forEach((x, i) => i < 3 && walk(x, `${path}[${i}]`));
    } else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(data, "");
  const cats = new Map();
  JSON.stringify(data).replace(/"(genre|genres|category|categories|subcategory|subCategory|tags|type)":("[^"]*"|\[[^\]]*\])/g, (all, k, v) => { cats.set(`${k}=${v}`.slice(0, 120), (cats.get(`${k}=${v}`.slice(0, 120)) ?? 0) + 1); });
  console.log(`NEXT ${u}: arrays ${found.map(([p, a]) => `${p}(${a.length})`).join(", ")}`);
  for (const [p, a] of found.slice(0, 3)) console.log(`FIRST ${p}: ${JSON.stringify(a[0]).slice(0, 2500)}`);
  console.log(`CATS: ${[...cats].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([k, n]) => `${k}×${n}`).join(" ;; ")}`);
}
