// One line-up entry -> the DJ names in it. Mirrors public.lineup_parts in
// supabase/migrations/20261218060000_b2b_sets.sql (the database does the real split when an
// event is published; this is for looking up DJ genres before that).
//   "BLNK B2B EXPROZ" -> ["BLNK", "EXPROZ"];  "Ben Klock (ANL)" -> ["Ben Klock"]

const SET_TYPE = /[([]?\s*\b(?:anl|adl|all[ -]?(?:night|day)[ -]?long)\b\s*[)\]]?/gi;

/** "anl" / "adl" when the entry says all night long / all day long. */
export function setTypeOf(entry) {
  const s = String(entry ?? "");
  if (/\b(anl|all[ -]?night[ -]?long)\b/i.test(s)) return "anl";
  if (/\b(adl|all[ -]?day[ -]?long)\b/i.test(s)) return "adl";
  return null;
}

export function lineupNames(entry) {
  return String(entry ?? "")
    .replace(/\s+/g, " ")
    .replace(SET_TYPE, " ")
    .split(/\s+(?:b[2-9]b|back[ -]to[ -]back|vs\.?|f2f)\s+/i)
    .map((n) =>
      n
        .replace(/^.*\sw\/\s*/i, "")
        .replace(/\s*\((?:live|dj[ -]?set|hybrid|vinyl|[a-z]{2})\)\s*$/i, "")
        .replace(/^[\s\-–—/|:,·•]+|[\s\-–—/|:,·•]+$/g, ""),
    )
    .filter((n) => /[\p{L}\p{N}]/u.test(n));
}
