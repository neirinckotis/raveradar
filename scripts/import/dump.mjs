// Temporary: prints raw data for writing site readers.
import { USER_AGENT } from "./scrape.mjs";
const get = async (u) => (await fetch(u, { headers: { "user-agent": USER_AGENT, accept: "text/html,application/json" } })).text();
const clean = (h) => h.replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, (m) => (/ld\+json|__NEXT_DATA__/.test(m) ? m.slice(0, 2000) : "")).replace(/\s+/g, " ");
let t = clean(await get("https://traumclub.com/"));
const hits = [...t.matchAll(/tickets\.traumclub\.com/g)].map((m) => m.index);
console.log(`=== TRAUM ${hits.length}`);
if (hits.length) console.log(t.slice(hits[0] - 5000, hits[0] + 1500));
let h = clean(await get("https://horstartsandmusic.com/club"));
console.log(`=== HORST club\n${h.slice(h.search(/page-header/i), h.search(/page-header/i) + 12000)}`);
const all = [];
for (let p = 1; p <= 12; p++) {
  const d = JSON.parse(await get(`https://api.agenda.brussels/events?size=400&page=${p}`));
  all.push(...d.data);
  if (p >= d.totalPages) break;
}
const nl = (c) => [c?.main?.translations?.nl, ...(c?.others?.translations?.nl ?? [])].join("/");
const counts = {};
for (const e of all) { const k = `${e.sub_type} | ${nl(e.categories)}`; counts[k] = (counts[k] ?? 0) + 1; }
console.log("=== CATS " + Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 120).map(([k, n]) => `${k}=${n}`).join(" ;; "));
console.log("=== KEYS " + Object.keys(all[0]).join(","));
const dj = all.filter((e) => !e.is_permanent && /DJ|Clubbing|Nightlife|Electro|Soirée|Fuif|Party/i.test(nl(e.categories)));
console.log(`=== DJ ${dj.length} dated=${all.filter((e) => e.date_start).length}`);
for (const e of dj.slice(0, 3)) {
  const { place, organizer, translations, ...rest } = e;
  console.log(JSON.stringify({ ...rest, nl: translations?.nl, place: place?.translations?.nl, lat: place?.location }).slice(0, 5000));
}
