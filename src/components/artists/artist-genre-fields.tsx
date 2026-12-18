"use client";

import { useState } from "react";
import { GenrePicker } from "@/components/forms/genre-picker";
import { SelectField } from "@/components/forms/fields";
import type { GenreOption } from "@/lib/genres/groups";

/**
 * Genres + main genre for a DJ (Beheer > DJ's). The main genre can only be one of the genres
 * chosen above it (Otis, 2026-12-18); unchecking that genre clears the main genre.
 */
export function ArtistGenreFields({
  id,
  genres,
  defaultGenres,
  defaultPrimary,
}: {
  id: string;
  genres: GenreOption[];
  defaultGenres: string[];
  defaultPrimary: string;
}) {
  const [chosen, setChosen] = useState(defaultGenres);
  const [primary, setPrimary] = useState(defaultGenres.includes(defaultPrimary) ? defaultPrimary : "");
  const options = genres.filter((g) => chosen.includes(g.slug)).map((g) => ({ value: g.slug, label: g.name }));
  const current = chosen.includes(primary) ? primary : "";

  return (
    <>
      <GenrePicker
        legend="Genres"
        name="genres"
        genres={genres}
        defaultValue={defaultGenres}
        onChange={(next) => {
          setChosen(next);
          // With one genre, that genre is the main genre.
          if (next.length === 1) setPrimary(next[0]);
        }}
      />
      <SelectField
        label="Hoofdgenre"
        name="primary_genre"
        id={id}
        optional
        placeholder={options.length ? "Geen" : "Kies eerst genres hierboven"}
        value={current}
        onChange={(e) => setPrimary(e.target.value)}
        disabled={!options.length}
        options={options}
        hint="Je kiest uit de genres die je hierboven aanvinkte."
      />
    </>
  );
}
