-- Raves.be: timetables. Every DJ in a line-up can get a set time (start and optional end, Belgian time).
-- The line-up is then shown in playing order with the hours. Safe to run more than once.

alter table public.event_artists add column if not exists set_start text;
alter table public.event_artists add column if not exists set_end text;
alter table public.event_artists drop constraint if exists event_artists_set_start_check;
alter table public.event_artists add constraint event_artists_set_start_check check (set_start is null or set_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table public.event_artists drop constraint if exists event_artists_set_end_check;
alter table public.event_artists add constraint event_artists_set_end_check check (set_end is null or set_end ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');

-- "23:00-01:00" -> part 1 = "23:00", part 2 = "01:00"; anything else -> null.
create or replace function public.set_time_part(v text, part int)
returns text language sql immutable set search_path = '' as $$
  select case
    when v ~ '^([01][0-9]|2[0-3]):[0-5][0-9](-([01][0-9]|2[0-3]):[0-5][0-9])?$' then nullif(split_part(v, '-', part), '')
  end;
$$;

-- Publishing a submission / saving an event now also stores the set times (same as the countries
-- version from 20261218030000, plus the set times).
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
  v_artist uuid;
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

  -- Line-up in running order; unknown DJ's are added to the DJ list.
  delete from public.event_artists where event_id = v_event;
  -- lineup_times (optional) holds the set time per DJ: "23:00" or "23:00-01:00".
  for v_name, v_time in
    select trim(x.value), p -> 'lineup_times' ->> (x.ord - 1)::int
    from jsonb_array_elements_text(coalesce(p -> 'lineup', '[]'::jsonb)) with ordinality x(value, ord)
    order by x.ord
  loop
    continue when v_name = '' or public.slugify(v_name) = '';
    select id into v_artist from public.artists where slug = public.slugify(v_name);
    if v_artist is null then
      insert into public.artists (slug, name) values (public.slugify(v_name), left(v_name, 120)) returning id into v_artist;
    end if;
    insert into public.event_artists (event_id, artist_id, position, set_start, set_end)
    values (v_event, v_artist, v_pos, public.set_time_part(v_time, 1), public.set_time_part(v_time, 2))
    on conflict do nothing;
    v_pos := v_pos + 1;
  end loop;

  return v_event;
end;
$$;
revoke execute on function public.apply_event_payload(jsonb, uuid, uuid, text, uuid) from public, anon, authenticated;

-- The importer fills in the line-up of events that are already on the site. New: when the source
-- publishes a timetable later, the set times are added to the DJ's that are already listed and the
-- line-up is put in playing order. A line-up that already has set times is left alone (an admin
-- may have corrected it).
drop function if exists public.import_set_lineup(uuid, text[]);
create or replace function public.import_set_lineup(p_event uuid, p_names text[], p_times text[] default null)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_name text;
  v_artist uuid;
  v_pos integer := 0;
  v_time text;
  i integer;
  v_has_times boolean := exists (select 1 from unnest(coalesce(p_times, '{}')) t where public.set_time_part(t, 1) is not null);
begin
  if exists (select 1 from public.event_artists where event_id = p_event) then
    if not v_has_times or exists (select 1 from public.event_artists where event_id = p_event and set_start is not null) then
      return 0;
    end if;
    -- Timetable for an existing line-up: times on matching DJ's, timetable order first, the rest after.
    for i in 1 .. coalesce(array_length(p_names, 1), 0) loop
      v_name := trim(p_names[i]);
      v_time := p_times[i];
      continue when v_name = '' or public.slugify(v_name) = '';
      select id into v_artist from public.artists where slug = public.slugify(v_name);
      continue when v_artist is null;
      update public.event_artists
        set set_start = public.set_time_part(v_time, 1), set_end = public.set_time_part(v_time, 2), position = v_pos
        where event_id = p_event and artist_id = v_artist;
      if found then v_pos := v_pos + 1; end if;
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
    continue when v_name = '' or public.slugify(v_name) = '';
    select id into v_artist from public.artists where slug = public.slugify(v_name);
    if v_artist is null then
      insert into public.artists (slug, name) values (public.slugify(v_name), left(v_name, 120)) returning id into v_artist;
    end if;
    insert into public.event_artists (event_id, artist_id, position, set_start, set_end)
    values (p_event, v_artist, v_pos, public.set_time_part(v_time, 1), public.set_time_part(v_time, 2))
    on conflict do nothing;
    v_pos := v_pos + 1;
    exit when v_pos >= 40;
  end loop;
  return v_pos;
end;
$$;
revoke execute on function public.import_set_lineup(uuid, text[], text[]) from public, anon, authenticated;
grant execute on function public.import_set_lineup(uuid, text[], text[]) to service_role;
