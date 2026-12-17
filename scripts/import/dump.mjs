// Temporary: prints raw data for writing site readers.
import { USER_AGENT } from "./scrape.mjs";
const get = async (u) => (await fetch(u, { headers: { "user-agent": USER_AGENT, accept: "text/html" } })).text();
let t = (await get("https://traumclub.com/")).replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, "").replace(/\s+/g, " ");
const i = t.indexOf("home_summary_list");
t = t.slice(i).replace(/<(?!\/?(a|span|img)\b)[^>]*>/g, "|").replace(/\|[\s|]*/g, "|").replace(/ (srcset|sizes|decoding|class|width|height|loading)="[^"]*"/g, "");
console.log(`=== TRAUM\n${t.slice(0, 9000)}`);
