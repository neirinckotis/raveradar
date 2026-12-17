import { groupGenres, type GenreOption } from "@/lib/genres/groups";

/** <option>s for a genre select: per group first "Alle …", then its genres. */
export function GenreOptions({ genres }: { genres: GenreOption[] }) {
  return (
    <>
      <option value="">Alle genres</option>
      {groupGenres(genres).map((group) => (
        <optgroup key={group.slug} label={group.name}>
          <option value={group.slug}>Alle {group.name.toLowerCase()}</option>
          {group.genres.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
