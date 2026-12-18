-- Raves.be: events outside Belgium (Otis, 2026-12-18). Organizers like Propaganda and Verknipt also
-- play in the Netherlands and further abroad. Those events get their own feeds (/nederland, /wereld).
-- The country is stored on the location (locations.country, ISO code, already there, default BE).
-- For events abroad "province" holds the country's name (e.g. "Nederland").

-- Postcodes abroad are not 4 digits ("1101 AX", "10115").
alter table public.locations drop constraint if exists locations_postal_code_check;
alter table public.locations add constraint locations_postal_code_check
  check (postal_code ~ '^[0-9A-Za-z][0-9A-Za-z -]{1,9}$');

-- Payloads may carry "country"; the location gets it.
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
  for v_name in select trim(x) from jsonb_array_elements_text(coalesce(p -> 'lineup', '[]'::jsonb)) x loop
    continue when v_name = '' or public.slugify(v_name) = '';
    select id into v_artist from public.artists where slug = public.slugify(v_name);
    if v_artist is null then
      insert into public.artists (slug, name) values (public.slugify(v_name), left(v_name, 120)) returning id into v_artist;
    end if;
    insert into public.event_artists (event_id, artist_id, position) values (v_event, v_artist, v_pos)
    on conflict do nothing;
    v_pos := v_pos + 1;
  end loop;

  return v_event;
end;
$$;
revoke execute on function public.apply_event_payload(jsonb, uuid, uuid, text, uuid) from public, anon, authenticated;
