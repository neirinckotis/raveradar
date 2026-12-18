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
