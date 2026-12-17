// Temporary: prints raw data for writing site readers.
import { USER_AGENT } from "./scrape.mjs";
const get = async (u) => (await fetch(u, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/json" } })).text();
for (const u of ["https://traumclub.com/", "https://www.clubwintercircus.be/", "https://horstartsandmusic.com/", "https://horstartsandmusic.com/club", "https://www.kinkystar.com/en/events/2026-12-19-belgian-junglists-night"]) {
  try {
    let h = await get(u);
    h = h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, (m) => (/ld\+json|__NEXT_DATA__|__NUXT/.test(m) ? m.slice(0, 3000) : "")).replace(/\s+/g, " ");
    const i = Math.max(0, h.search(/<main|<body/i));
    console.log(`=== ${u} (${h.length})\n${h.slice(i, i + 14000)}\n`);
  } catch (e) { console.log(`=== ${u} FOUT ${e.message}`); }
}
const d = JSON.parse(await get("https://api.agenda.brussels/events?size=400&page=1"));
const dj = d.data.filter((e) => /"(DJ|Dance)"/.test(JSON.stringify(e.categories)) || /DJ/.test(JSON.stringify(e.categories)));
console.log(`=== agenda.brussels DJ: ${dj.length}`);
for (const e of dj.slice(0, 2)) {
  const t = { ...e, translations: { nl: e.translations?.nl } };
  console.log(JSON.stringify(t).slice(0, 9000));
}
