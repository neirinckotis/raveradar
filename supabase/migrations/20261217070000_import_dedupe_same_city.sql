-- Raves.be: an imported event only counts as "already on the site" when it is in the
-- same city. Before, "Adam Beyer & Kevin de Vries at GARAGE" (Antwerpen) was skipped
-- because "... at Kompass" (Gent) existed that night. Safe to run more than once.

create or replace function public.import_submit_events(p_source uuid, p_items jsonb, p_error text default null, p_method text default null)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  src public.import_sources;
  item jsonb;
  p jsonb;
  v_starts timestamptz;
  v_text text;
  v_genres jsonb;
  n_new int := 0;
  n_known int := 0;
  n_dup int := 0;
  n_bad int := 0;
begin
  select * into src from public.import_sources where id = p_source;
  if src.id is null then raise exception 'Bron niet gevonden'; end if;

  for item in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    begin
      p := item -> 'payload';
      if p is null or coalesce(trim(item ->> 'external_id'), '') = '' then n_bad := n_bad + 1; continue; end if;
      if exists (select 1 from public.event_submissions where external_id = item ->> 'external_id') then
        n_known := n_known + 1; continue;
      end if;
      v_starts := (p ->> 'starts_at')::timestamptz;
      if v_starts < now() then n_bad := n_bad + 1; continue; end if;
      if (p ->> 'type') not in ('Clubnacht', 'Rave', 'Warehouse', 'Festival', 'Open air', 'Afterparty') then
        p := jsonb_set(p, '{type}', '"Clubnacht"');
      end if;
      if coalesce(p ->> 'postal_code', '') !~ '^[0-9]{4}$' then p := jsonb_set(p, '{postal_code}', 'null'); end if;

      -- Already on the site (or waiting in Inzendingen from another source)?
      if exists (
        select 1 from public.events e join public.locations l on l.id = e.location_id
        where e.starts_at between v_starts - interval '14 hours' and v_starts + interval '14 hours'
          and e.status not in ('rejected', 'cancelled')
          and lower(l.city) = lower(coalesce(p ->> 'city', ''))
          and (extensions.similarity(lower(e.name), lower(p ->> 'name')) > 0.55
               or (l.slug = public.slugify(concat_ws(' ', p ->> 'venue', p ->> 'city'))
                   and extensions.similarity(lower(e.name), lower(p ->> 'name')) > 0.25))
      ) or exists (
        select 1 from public.event_submissions s
        where s.status = 'pending'
          and (s.payload ->> 'starts_at')::timestamptz between v_starts - interval '14 hours' and v_starts + interval '14 hours'
          and extensions.similarity(lower(s.payload ->> 'name'), lower(p ->> 'name')) > 0.55
          and lower(coalesce(s.payload ->> 'city', '')) = lower(coalesce(p ->> 'city', ''))
      ) then
        n_dup := n_dup + 1;
        -- Remember it, so it is not checked again every night.
        insert into public.event_submissions (submitted_by, payload, status, source, import_source_id, external_id, source_url, review_note, reviewed_at)
        values (null, p, 'rejected', 'import', src.id, item ->> 'external_id', item ->> 'source_url', 'Automatisch overgeslagen: bestaat al', now())
        on conflict (external_id) do nothing;
        continue;
      end if;

      -- Genres: the source's own, plus genre names that appear in the title or text.
      v_text := lower(concat_ws(' ', p ->> 'name', p ->> 'description'));
      select coalesce(jsonb_agg(distinct g.slug), '[]'::jsonb) into v_genres
      from public.genres g
      where g.slug = any (src.genres)
         or g.slug in (select jsonb_array_elements_text(coalesce(p -> 'genres', '[]'::jsonb)))
         or v_text ~ ('(^|[^a-z])' || regexp_replace(lower(g.name), '([.+*?^$()\[\]{}|\\])', '\\\1', 'g') || '($|[^a-z])');
      p := jsonb_set(p, '{genres}', v_genres);
      if coalesce(p ->> 'organizer_name', '') = '' then
        p := jsonb_set(p, '{organizer_name}', to_jsonb(coalesce(src.organizer_name, src.name)));
      end if;

      insert into public.event_submissions (submitted_by, payload, status, source, import_source_id, external_id, source_url)
      values (null, p, 'pending', 'import', src.id, item ->> 'external_id', item ->> 'source_url')
      on conflict (external_id) do nothing;
      if found then n_new := n_new + 1; else n_known := n_known + 1; end if;
    exception when others then
      n_bad := n_bad + 1;
    end;
  end loop;

  update public.import_sources set
    last_run_at = now(), last_method = p_method, last_found = jsonb_array_length(coalesce(p_items, '[]'::jsonb)),
    last_new = n_new, last_error = p_error
  where id = src.id;

  return jsonb_build_object('new', n_new, 'known', n_known, 'duplicates', n_dup, 'invalid', n_bad);
end;
$$;
revoke execute on function public.import_submit_events(uuid, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.import_submit_events(uuid, jsonb, text, text) to service_role;

-- Give the events that were skipped as "bestaat al" a new chance at the next import.
delete from public.event_submissions
where source = 'import' and status = 'rejected' and review_note = 'Automatisch overgeslagen: bestaat al';
