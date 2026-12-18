-- Raves.be: B2B sets and all night long / all day long.
-- "BLNK B2B EXPROZ" on a line-up means two DJ's playing together: each gets their own DJ page, and
-- the line-up remembers that they play B2B. "ANL" (all night long) and "ADL" (all day long) are not
-- part of the DJ's name but the kind of set. Also cleans up the DJ list that was made before.
-- Keeps set_start / set_end as they are. Safe to run more than once.

alter table public.event_artists add column if not exists b2b_with_previous boolean not null default false;
alter table public.event_artists add column if not exists set_type text;
alter table public.event_artists drop constraint if exists event_artists_set_type_check;
alter table public.event_artists add constraint event_artists_set_type_check check (set_type is null or set_type in ('anl', 'adl'));

-- One line-up entry -> the DJ's in it.
--   "BLNK B2B EXPROZ"            -> BLNK, EXPROZ
--   "Ben Klock (ANL)"            -> Ben Klock, set type anl
--   "A vs B", "A b3b B b3b C"    -> A, B (, C)
--   "Natte Visstick & Mr. Polska" -> split only when every name is already a known DJ
--                                   ("Camo & Krooked" stays one act)
--   "Cocoon w/ NVST"             -> NVST (host w/ DJ);  "Egna (FR)" -> Egna
--   "All night long" on its own  -> no DJ (the caller gives the set type to the DJ before it)
create or replace function public.lineup_parts(p_entry text)
returns table (ord int, name text, set_type text)
language plpgsql stable set search_path = '' as $$
declare
  v text := btrim(regexp_replace(coalesce(p_entry, ''), '\s+', ' ', 'g'));
  v_type text;
  v_part text;
  v_sub text[];
  v_names text[] := '{}';
  v_n text;
  i int := 0;
begin
  if v ~* '\m(anl|all[ -]?night[ -]?long)\M' then v_type := 'anl';
  elsif v ~* '\m(adl|all[ -]?day[ -]?long)\M' then v_type := 'adl';
  end if;
  v := regexp_replace(v, '[(\[]?\s*\m(anl|adl|all[ -]?(night|day)[ -]?long)\M\s*[)\]]?', ' ', 'gi');

  foreach v_part in array regexp_split_to_array(v, '\s+(b[2-9]b|back[ -]to[ -]back|vs\.?|f2f)\s+', 'i') loop
    v_part := btrim(v_part);
    -- "A & B", "A x B", "A + B", "A and B": only when every name already has a DJ page.
    v_sub := regexp_split_to_array(v_part, '\s+(&|x|\+|and)\s+', 'i');
    if array_length(v_sub, 1) > 1 and not exists (
      select 1 from unnest(v_sub) s
      where not exists (select 1 from public.artists a where a.slug = public.slugify(btrim(s)))
    ) then
      v_names := v_names || v_sub;
    else
      v_names := v_names || v_part;
    end if;
  end loop;

  foreach v_n in array v_names loop
    v_n := btrim(v_n);
    v_n := regexp_replace(v_n, '^.*\sw/\s*', '', 'i');
    v_n := regexp_replace(v_n, '\s*\((live|dj[ -]?set|hybrid|vinyl|[a-z]{2})\)\s*$', '', 'i');
    v_n := btrim(v_n, ' -–—/|:,·•');
    continue when public.slugify(v_n) = '';
    ord := i; name := left(v_n, 120); set_type := v_type;
    return next;
    i := i + 1;
  end loop;
end;
$$;

-- Adds one line-up entry to an event, from position p_pos on. Returns the next free position.
-- p_time = "23:00" or "23:00-01:00" (same for everyone in a B2B).
create or replace function public.add_lineup_entry(p_event uuid, p_entry text, p_time text, p_pos int)
returns int language plpgsql volatile security definer set search_path = '' as $$
declare
  r record;
  v_artist uuid;
  v_first boolean := true;
  v_type text;
begin
  for r in select * from public.lineup_parts(p_entry) order by ord loop
    select id into v_artist from public.artists where slug = public.slugify(r.name);
    if v_artist is null then
      insert into public.artists (slug, name) values (public.slugify(r.name), r.name) returning id into v_artist;
    end if;
    insert into public.event_artists (event_id, artist_id, position, set_start, set_end, b2b_with_previous, set_type)
    values (p_event, v_artist, p_pos, public.set_time_part(p_time, 1), public.set_time_part(p_time, 2), not v_first, r.set_type)
    on conflict do nothing;
    if found then
      p_pos := p_pos + 1;
      v_first := false;
    end if;
  end loop;
  -- "All night long" as its own line: it belongs to the DJ just before it.
  if v_first and p_pos > 0 then
    v_type := case when p_entry ~* '\m(anl|all[ -]?night[ -]?long)\M' then 'anl'
                   when p_entry ~* '\m(adl|all[ -]?day[ -]?long)\M' then 'adl' end;
    if v_type is not null then
      update public.event_artists set set_type = v_type where event_id = p_event and position = p_pos - 1;
    end if;
  end if;
  return p_pos;
end;
$$;
revoke execute on function public.add_lineup_entry(uuid, text, text, int) from public, anon, authenticated;

-- Publishing a submission / saving an event (same as the set-times version from 20261218050000,
-- but every line-up entry goes through add_lineup_entry).
create or replace function public.apply_event_payload(p jsonb, target uuid, org uuid, src text, actor uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_loc uuid;
  v_org uuid := org;
  v_event uuid := target;
  v_starts timestamptz := (p ->> 'starts_at')::timestamptz;
  v_loc_slug text := public.slugify(concat_ws(' ', p ->> 'venue', p ->> 'city'));
  -- Country (ISO code). Missing = Belgium, as before.
  v_country text := case when upper(coalesce(p ->> 'country', '')) ~ '^[A-Z]{2}$' then upper(p ->> 'country') else 'BE' end;
  v_org_name text := nullif(trim(p ->> 'organizer_name'), '');
  v_name text;
  v_pos int := 0;
  v_time text;
begin
  if coalesce(trim(p ->> 'name'), '') = '' then raise exception 'Eventnaam ontbreekt'; end if;
  if coalesce(trim(p ->> 'venue'), '') = '' or coalesce(trim(p ->> 'city'), '') = '' then
    raise exception 'Locatie of stad ontbreekt';
  end if;

  -- Location: reuse the venue in that city, fill in what was missing.
  select id into v_loc from public.locations where slug = v_loc_slug;
  if v_loc is null then
    insert into public.locations (slug, name, street, postal_code, city, province, country)
    values (v_loc_slug, trim(p ->> 'venue'), nullif(trim(p ->> 'street'), ''), nullif(trim(p ->> 'postal_code'), ''),
            trim(p ->> 'city'), coalesce(nullif(p ->> 'province', ''), case when v_country = 'BE' then 'Brussel' else v_country end), v_country)
    returning id into v_loc;
  else
    update public.locations set
      street = coalesce(nullif(trim(p ->> 'street'), ''), street),
      postal_code = coalesce(nullif(trim(p ->> 'postal_code'), ''), postal_code),
      province = coalesce(nullif(p ->> 'province', ''), province),
      country = v_country
    where id = v_loc;
  end if;

  -- Organizer: the linked one, or find / create one by name.
  if v_org is null and v_org_name is not null then
    select id into v_org from public.organizers
    where status = 'approved' and (slug = public.slugify(v_org_name) or lower(name) = lower(v_org_name))
    limit 1;
    if v_org is null then
      insert into public.organizers (slug, name, status, reviewed_by, reviewed_at)
      values (public.unique_slug('public.organizers', v_org_name), v_org_name, 'approved', actor, now())
      returning id into v_org;
    end if;
  end if;
  if v_org is null and v_event is not null then
    select organizer_id into v_org from public.events where id = v_event;
  end if;
  if v_org is null then raise exception 'Organisator ontbreekt'; end if;

  if v_event is null then
    insert into public.events (slug, name, type, description, starts_at, ends_at, location_id, organizer_id,
      price_from, ticket_url, website_url, instagram, facebook, min_age, cover_url, status, source,
      created_by, published_at)
    values (
      public.unique_slug('public.events', concat_ws(' ', p ->> 'name', p ->> 'city', to_char(v_starts at time zone 'Europe/Brussels', 'YYYY-MM-DD'))),
      trim(p ->> 'name'), p ->> 'type', nullif(trim(p ->> 'description'), ''), v_starts,
      (nullif(p ->> 'ends_at', ''))::timestamptz, v_loc, v_org,
      (nullif(p ->> 'price_from', ''))::numeric, nullif(p ->> 'ticket_url', ''), nullif(p ->> 'website_url', ''),
      nullif(p ->> 'instagram', ''), nullif(p ->> 'facebook', ''), (nullif(p ->> 'min_age', ''))::smallint,
      nullif(p ->> 'cover_url', ''), 'published', src, actor, now())
    returning id into v_event;
  else
    update public.events set
      name = trim(p ->> 'name'), type = p ->> 'type', description = nullif(trim(p ->> 'description'), ''),
      starts_at = v_starts, ends_at = (nullif(p ->> 'ends_at', ''))::timestamptz, location_id = v_loc,
      organizer_id = v_org, price_from = (nullif(p ->> 'price_from', ''))::numeric,
      ticket_url = nullif(p ->> 'ticket_url', ''), website_url = nullif(p ->> 'website_url', ''),
      instagram = nullif(p ->> 'instagram', ''), facebook = nullif(p ->> 'facebook', ''),
      min_age = (nullif(p ->> 'min_age', ''))::smallint, cover_url = nullif(p ->> 'cover_url', '')
    where id = v_event;
    if not found then raise exception 'Event bestaat niet meer'; end if;
  end if;

  -- Genres (by slug)
  delete from public.event_genres where event_id = v_event;
  insert into public.event_genres (event_id, genre_id)
  select v_event, g.id from public.genres g
  where g.slug in (select jsonb_array_elements_text(coalesce(p -> 'genres', '[]'::jsonb)))
  on conflict do nothing;

  -- Line-up in running order; unknown DJ's are added to the DJ list, B2B's are split into their DJ's.
  delete from public.event_artists where event_id = v_event;
  -- lineup_times (optional) holds the set time per entry: "23:00" or "23:00-01:00".
  for v_name, v_time in
    select trim(x.value), p -> 'lineup_times' ->> (x.ord - 1)::int
    from jsonb_array_elements_text(coalesce(p -> 'lineup', '[]'::jsonb)) with ordinality x(value, ord)
    order by x.ord
  loop
    continue when v_name = '';
    v_pos := public.add_lineup_entry(v_event, v_name, v_time, v_pos);
  end loop;

  return v_event;
end;
$$;
revoke execute on function public.apply_event_payload(jsonb, uuid, uuid, text, uuid) from public, anon, authenticated;

-- The importer fills in the line-up of events that are already on the site (same as the
-- set-times version, with B2B's split into their DJ's).
create or replace function public.import_set_lineup(p_event uuid, p_names text[], p_times text[] default null)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_name text;
  v_artist uuid;
  v_pos integer := 0;
  v_time text;
  r record;
  i integer;
  v_has_times boolean := exists (select 1 from unnest(coalesce(p_times, '{}')) t where public.set_time_part(t, 1) is not null);
begin
  if exists (select 1 from public.event_artists where event_id = p_event) then
    if not v_has_times or exists (select 1 from public.event_artists where event_id = p_event and set_start is not null) then
      return 0;
    end if;
    -- Timetable for an existing line-up: times on matching DJ's, timetable order first, the rest after.
    for i in 1 .. coalesce(array_length(p_names, 1), 0) loop
      v_time := p_times[i];
      for r in select * from public.lineup_parts(p_names[i]) order by ord loop
        select id into v_artist from public.artists where slug = public.slugify(r.name);
        continue when v_artist is null;
        update public.event_artists
          set set_start = public.set_time_part(v_time, 1), set_end = public.set_time_part(v_time, 2), position = v_pos,
              b2b_with_previous = r.ord > 0, set_type = coalesce(r.set_type, set_type)
          where event_id = p_event and artist_id = v_artist;
        if found then v_pos := v_pos + 1; end if;
      end loop;
    end loop;
    if v_pos = 0 then return 0; end if;
    update public.event_artists ea set position = v_pos + o.n
    from (
      select artist_id, row_number() over (order by position) - 1 as n
      from public.event_artists where event_id = p_event and set_start is null
    ) o
    where ea.event_id = p_event and ea.artist_id = o.artist_id;
    return v_pos;
  end if;

  for i in 1 .. coalesce(array_length(p_names, 1), 0) loop
    v_name := trim(p_names[i]);
    v_time := case when p_times is not null then p_times[i] end;
    continue when v_name = '';
    v_pos := public.add_lineup_entry(p_event, v_name, v_time, v_pos);
    exit when v_pos >= 40;
  end loop;
  return v_pos;
end;
$$;
revoke execute on function public.import_set_lineup(uuid, text[], text[]) from public, anon, authenticated;
grant execute on function public.import_set_lineup(uuid, text[], text[]) to service_role;

-- ---------------------------------------------------------------------------
-- Clean up the DJ list made so far.
-- ---------------------------------------------------------------------------
-- Names that need a hand: typos, two DJ's joined with "&", and texts from club websites that
-- ended up as a DJ ('' = not a DJ, drop it from the line-up).
drop table if exists pg_temp.lineup_fixes;
drop table if exists pg_temp.lineup_wrong;
create temporary table lineup_fixes (from_name text primary key, to_entry text not null);
insert into lineup_fixes values
  ('Adriana Lopex', 'Adriana Lopez'),
  ('Ron Albrecht & XDB', 'Ron Albrecht B2B XDB'),
  ('FØSS (listed across the full run on the official page)', 'FØSS'),
  ('Canvas Klub (Workshop x Dance Battle)', ''),
  ('C11', ''),
  ('more', ''),
  ('Location', ''),
  ('Event hours', ''),
  ('999999999', ''),
  ('Is there a cloakroom?', ''),
  ('Is there an age restriction?', ''),
  ('Yes, a cloakroom is available on-site.', ''),
  ('Extrema 2027 | May 14–16', '')
on conflict do nothing;

-- DJ's whose name is really something else (a B2B, "ANL", "(FR)", a fix above).
create temporary table lineup_wrong as
select a.id, coalesce(f.to_entry, a.name) as entry
from public.artists a
left join lineup_fixes f on f.from_name = a.name
where f.from_name is not null
   or (select coalesce(string_agg(lp.name, '|' order by lp.ord), '') || coalesce(max(lp.set_type), '')
       from public.lineup_parts(a.name) lp) is distinct from a.name;

-- Rebuild the line-ups that use them (keeping order and set times).
do $$
declare
  ev uuid;
  r record;
  v_pos int;
  v_rows jsonb;
begin
  for ev in select distinct ea.event_id from public.event_artists ea join lineup_wrong w on w.id = ea.artist_id loop
    select jsonb_agg(jsonb_build_object(
             'entry', coalesce(w.entry, a.name),
             'time', concat_ws('-', ea.set_start, ea.set_end),
             'b2b', ea.b2b_with_previous,
             'type', ea.set_type) order by ea.position)
      into v_rows
      from public.event_artists ea
      join public.artists a on a.id = ea.artist_id
      left join lineup_wrong w on w.id = ea.artist_id
      where ea.event_id = ev;
    delete from public.event_artists where event_id = ev;
    v_pos := 0;
    for r in select x.value as row from jsonb_array_elements(v_rows) x loop
      continue when r.row ->> 'entry' = '';
      v_pos := public.add_lineup_entry(ev, r.row ->> 'entry', r.row ->> 'time', v_pos);
    end loop;
  end loop;
end;
$$;

-- The wrong DJ pages themselves go (only when no event uses them any more).
delete from public.artists a
using lineup_wrong w
where a.id = w.id
  and not exists (select 1 from public.event_artists ea where ea.artist_id = a.id);

drop table lineup_fixes;
drop table lineup_wrong;
