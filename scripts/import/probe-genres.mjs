// Temporary: try DJ genre lookups.
import { lookupDj } from "./genres.mjs";
for (const n of process.argv.slice(2)) console.log(n, "=>", JSON.stringify(await lookupDj(n)));
