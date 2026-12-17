// Temporary: print the main text and line-up-ish HTML of a few event pages.
import { politeGet, mainText, jsonLdObjects } from "./scrape.mjs";
const urls = process.argv.slice(2);
for (const u of urls) {
  try {
    const r = await politeGet(u);
    console.log(`\n=================== ${u} (${r.status})`);
    const ld = jsonLdObjects(r.text).filter((o) => o.performer || o.performers);
    if (ld.length) console.log("JSONLD performer:", JSON.stringify(ld.map((o) => o.performer ?? o.performers)).slice(0, 800));
    console.log("TEXT:", mainText(r.text).slice(0, 2500));
    const html = r.text;
    for (const m of html.matchAll(/line-?up|artist|performer|dj-?set/gi)) {
      if (m.index % 1 === 0) { console.log("HTML@", m.index, html.slice(Math.max(0, m.index - 200), m.index + 400).replace(/\s+/g, " ")); }
    }
  } catch (e) { console.log(u, "ERR", e.message); }
}
