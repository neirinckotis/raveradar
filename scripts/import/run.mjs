// Nightly import of events from organizer websites into Raves.be "Inzendingen".
//
//   node scripts/import/run.mjs                 reads the sources from the database and submits what it finds
//   node scripts/import/run.mjs --probe FILE    only reads the sites in FILE (JSON list) and prints the result
//
// Needs SUPABASE_SECRET_KEY (GitHub secret) for the first form. Nothing is published:
// every new event lands in Inzendingen, where an admin approves it.
import { readFile, appendFile } from "node:fs/promises";
import { scrapeSource } from "./scrape.mjs";

const SUPABASE_URL = process.env.SUPABASE_URL || "https://xnhpuxfkuzzedrbayqnj.supabase.co";
const KEY = process.env.SUPABASE_SECRET_KEY || "";
const inActions = Boolean(process.env.GITHUB_ACTIONS);

const summary = [];
const note = (level, title, msg) => {
  console.log(`${title}: ${msg}`);
  if (inActions) console.log(`::${level} title=${title.replace(/[,:\n]/g, " ")}::${msg.replace(/\n/g, " | ")}`);
};

async function db(path, init = {}) {
  const headers = { apikey: KEY, "content-type": "application/json", ...(init.headers ?? {}) };
  if (KEY.startsWith("eyJ")) headers.authorization = `Bearer ${KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers });
  const body = await res.text();
  if (!res.ok) throw new Error(`database ${res.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}

async function main() {
  const probeIdx = process.argv.indexOf("--probe");
  const probe = probeIdx > -1;
  let sources;
  if (probe) {
    sources = JSON.parse(await readFile(process.argv[probeIdx + 1], "utf8"));
  } else {
    if (!KEY) {
      note("error", "Geen sleutel", "SUPABASE_SECRET_KEY ontbreekt. Voeg hem toe als GitHub secret.");
      process.exit(1);
    }
    sources = await db("import_sources?select=*&active=eq.true&order=name");
  }
  const only = process.env.ONLY_SOURCE?.trim().toLowerCase();
  if (only) sources = sources.filter((s) => s.name.toLowerCase().includes(only));

  let totalNew = 0;
  for (const source of sources) {
    const started = Date.now();
    const r = await scrapeSource(source);
    const secs = ((Date.now() - started) / 1000).toFixed(0);
    let result = { new: 0, known: 0, duplicates: 0 };
    let error = r.error;
    if (!probe) {
      try {
        result = await db("rpc/import_submit_events", {
          method: "POST",
          body: JSON.stringify({ p_source: source.id, p_items: r.events, p_error: error, p_method: r.method }),
        });
      } catch (e) {
        error = `opslaan mislukt: ${e.message}`;
      }
    }
    totalNew += result.new ?? 0;
    const line = probe
      ? `${r.events.length} events (${r.method ?? "geen"}, ${r.pages} pagina's, ${secs}s)${error ? ` FOUT: ${error}` : ""} | ${r.log.join(" | ")}`
      : `${r.events.length} gevonden, ${result.new} nieuw, ${result.known} al bekend, ${result.duplicates} dubbel${error ? ` | FOUT: ${error}` : ""}`;
    note(error && !r.events.length ? "warning" : "notice", source.name, line);
    if (probe) for (const e of r.events.slice(0, 3)) console.log(`   - ${e.payload.starts_at} ${e.payload.name} @ ${e.payload.venue}, ${e.payload.city} [${e.payload.lineup.slice(0, 4).join(", ")}]`);
    summary.push(`| ${source.name} | ${r.events.length} | ${probe ? r.method ?? "–" : result.new} | ${error ?? ""} |`);
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      [`## Import ${probe ? "(test)" : ""}`, "", `| Bron | Gevonden | ${probe ? "Methode" : "Nieuw"} | Probleem |`, "|---|---|---|---|", ...summary, ""].join("\n"),
    );
  }
  if (!probe) console.log(`Klaar: ${totalNew} nieuwe inzendingen.`);
}

main().catch((e) => {
  note("error", "Import gestopt", String(e?.message ?? e));
  process.exit(1);
});
