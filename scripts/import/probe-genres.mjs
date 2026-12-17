// Temporary: try MusicBrainz genre lookups.
import { lookupMusicBrainz } from "./genres.mjs";
for (const n of process.argv.slice(2)) console.log(n, "=>", JSON.stringify(await lookupMusicBrainz(n)));
