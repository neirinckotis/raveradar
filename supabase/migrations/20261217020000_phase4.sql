-- Raves.be phase 4: organizer requests, event submissions with approval, admin dashboard.
-- Runs after 20261217000000_init.sql. Safe to run more than once.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- Same rules as slugify() in src/lib/taxonomy.ts.
create or replace function public.slugify(value text)
returns text language sql stable set search_path = '' as $$
  select trim(both '-' from regexp_replace(
    replace(lower(extensions.unaccent(coalesce(value, ''))), '&', 'and'),
    '[^a-z0-9]+', '-', 'g'));
$$;

-- A slug that is not used yet in the given table ("naam", "naam-2", "naam-3", ...).
create or replace function public.unique_slug(tbl regclass, base text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  s text := left(coalesce(nullif(public.slugify(base), ''), 'item'), 80);
  candidate text := s;
  n int := 1;
  taken boolean;
begin
  s := trim(both '-' from s);
  candidate := s;
  loop
    execute format('select exists (select 1 from %s where slug = $1)', tbl) into taken using candidate;
    exit when not taken;
    n := n + 1;
    candidate := s || '-' || n;
  end loop;
  return candidate;
end;
$$;
revoke execute on function public.unique_slug(regclass, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Submissions: where they came from, and which event a change request is for.
-- payload keys: name, type, description, starts_at, ends_at, venue, street, postal_code,
-- city, province, genres (slugs), lineup (names), organizer_name, ticket_url, website_url,
-- instagram, facebook, price_from, min_age, cover_url.
-- ---------------------------------------------------------------------------
alter table public.event_submissions
  add column if not exists source text not null default 'formulier',
  add column if not exists target_event_id uuid references public.events (id) on delete cascade;
create index if not exists event_submissions_target_idx on public.event_submissions (target_event_id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'event_submissions_payload_size') then
    alter table public.event_submissions
      add constraint event_submissions_payload_size check (pg_column_size(payload) < 32768);
  end if;
end $$;

-- Only approved organizers submit events (for their own organizer) or changes to their own events.
create or replace function public.owns_event(ev uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.events e where e.id = ev and public.owns_organizer(e.organizer_id));
$$;

drop policy if exists "event_submissions: create" on public.event_submissions;
create policy "event_submissions: create" on public.event_submissions for insert to authenticated
  with check (
    submitted_by = (select auth.uid()) and status = 'pending' and reviewed_by is null and event_id is null
    and source = 'formulier'
    and organizer_id is not null and public.owns_organizer(organizer_id)
    and (target_event_id is null or public.owns_event(target_event_id))
  );
drop policy if exists "event_submissions: edit own pending" on public.event_submissions;
create policy "event_submissions: edit own pending" on public.event_submissions for update to authenticated
  using (submitted_by = (select auth.uid()) and status = 'pending')
  with check (
    submitted_by = (select auth.uid()) and status = 'pending' and reviewed_by is null and event_id is null
    and organizer_id is not null and public.owns_organizer(organizer_id)
    and (target_event_id is null or public.owns_event(target_event_id))
  );
drop policy if exists "event_submissions: withdraw own pending" on public.event_submissions;
create policy "event_submissions: withdraw own pending" on public.event_submissions for delete to authenticated
  using (submitted_by = (select auth.uid()) and status = 'pending');
-- Users may only change the content of their own pending submission.
revoke update on public.event_submissions from authenticated;
grant update (payload, organizer_id) on public.event_submissions to authenticated;

-- Images attached to a submission: submissions/<user id>/...
drop policy if exists "media: own submission images" on storage.objects;
create policy "media: own submission images" on storage.objects for all to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'submissions'
         and (storage.foldername(name))[2] = (select auth.uid())::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'submissions'
              and (storage.foldername(name))[2] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- Turning a payload into a published event (only reachable through the admin functions below)
-- ---------------------------------------------------------------------------
create or replace function public.apply_event_payload(p jsonb, target uuid, org uuid, src text, actor uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_loc uuid;
  v_org uuid := org;
  v_event uuid := target;
  v_starts timestamptz := (p ->> 'starts_at')::timestamptz;
  v_loc_slug text := public.slugify(concat_ws(' ', p ->> 'venue', p ->> 'city'));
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
    insert into public.locations (slug, name, street, postal_code, city, province)
    values (v_loc_slug, trim(p ->> 'venue'), nullif(trim(p ->> 'street'), ''), nullif(trim(p ->> 'postal_code'), ''),
            trim(p ->> 'city'), coalesce(nullif(p ->> 'province', ''), 'Brussel'))
    returning id into v_loc;
  else
    update public.locations set
      street = coalesce(nullif(trim(p ->> 'street'), ''), street),
      postal_code = coalesce(nullif(trim(p ->> 'postal_code'), ''), postal_code),
      province = coalesce(nullif(p ->> 'province', ''), province)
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

-- ---------------------------------------------------------------------------
-- Admin functions
-- ---------------------------------------------------------------------------
create or replace function public.require_admin()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Alleen beheerders mogen dit doen' using errcode = '42501'; end if;
end;
$$;

-- Approve a submission: creates (or, for a change request, updates) the event and publishes it.
create or replace function public.admin_approve_submission(sub uuid, note text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  s public.event_submissions;
  v_event uuid;
begin
  perform public.require_admin();
  select * into s from public.event_submissions where id = sub for update;
  if s.id is null then raise exception 'Inzending niet gevonden'; end if;
  if s.status <> 'pending' then raise exception 'Deze inzending is al behandeld'; end if;
  v_event := public.apply_event_payload(s.payload, s.target_event_id, s.organizer_id,
    case when s.source = 'formulier' then 'submission' else s.source end, (select auth.uid()));
  update public.event_submissions
  set status = 'approved', event_id = v_event, review_note = nullif(trim(note), ''),
      reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = sub;
  return v_event;
end;
$$;

create or replace function public.admin_reject_submission(sub uuid, note text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.event_submissions
  set status = 'rejected', review_note = nullif(trim(note), ''), reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = sub and status = 'pending';
  if not found then raise exception 'Deze inzending is al behandeld'; end if;
end;
$$;

-- Admin adds or edits an event directly (published right away when new).
create or replace function public.admin_save_event(p jsonb, target uuid default null, org uuid default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return public.apply_event_payload(p, target, org, 'manual', (select auth.uid()));
end;
$$;

-- Events that look like the same party: same night and a similar name or the same venue.
create or replace function public.find_event_duplicates(
  p_name text, p_starts timestamptz, p_venue text default null, p_city text default null, p_exclude uuid default null)
returns table (id uuid, slug text, name text, starts_at timestamptz, venue text, city text, status public.event_status, score real)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
  select e.id, e.slug, e.name, e.starts_at, l.name, l.city, e.status,
         greatest(extensions.similarity(lower(e.name), lower(p_name)),
                  case when l.slug = public.slugify(concat_ws(' ', p_venue, p_city)) then 0.9 else 0 end)::real
  from public.events e
  join public.locations l on l.id = e.location_id
  where e.starts_at between p_starts - interval '20 hours' and p_starts + interval '20 hours'
    and (p_exclude is null or e.id <> p_exclude)
    and e.status not in ('rejected')
    and (extensions.similarity(lower(e.name), lower(p_name)) > 0.3
         or l.slug = public.slugify(concat_ws(' ', p_venue, p_city)))
  order by 8 desc
  limit 5;
end;
$$;

-- All pairs of upcoming events that look like duplicates of each other.
create or replace function public.admin_duplicate_pairs()
returns table (a_id uuid, a_slug text, a_name text, a_starts timestamptz, a_venue text, a_status public.event_status,
               b_id uuid, b_slug text, b_name text, b_starts timestamptz, b_venue text, b_status public.event_status,
               same_venue boolean, name_score real)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
  select a.id, a.slug, a.name, a.starts_at, la.name, a.status,
         b.id, b.slug, b.name, b.starts_at, lb.name, b.status,
         a.location_id = b.location_id,
         extensions.similarity(lower(a.name), lower(b.name))::real
  from public.events a
  join public.events b on b.id > a.id
    and b.starts_at between a.starts_at - interval '20 hours' and a.starts_at + interval '20 hours'
  join public.locations la on la.id = a.location_id
  join public.locations lb on lb.id = b.location_id
  where a.starts_at > now() - interval '1 day'
    and a.status not in ('rejected', 'cancelled') and b.status not in ('rejected', 'cancelled')
    and (a.location_id = b.location_id or extensions.similarity(lower(a.name), lower(b.name)) > 0.45)
  order by a.starts_at
  limit 200;
end;
$$;

-- Users with their e-mail address (auth.users is not reachable from the app otherwise).
create or replace function public.admin_list_users()
returns table (id uuid, email text, display_name text, city text, role public.user_role,
               created_at timestamptz, last_sign_in_at timestamptz, organizers text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.require_admin();
  return query
  select p.id, u.email::text, p.display_name, p.city, p.role, u.created_at, u.last_sign_in_at,
         (select string_agg(o.name || case when o.status = 'approved' then '' else ' (' || o.status || ')' end, ', ')
          from public.organizers o where o.owner_id = p.id)
  from public.profiles p
  join auth.users u on u.id = p.id
  order by u.created_at desc
  limit 2000;
end;
$$;

-- Role changes: admins only, and never your own (so nobody locks themself out).
create or replace function public.set_user_role(target uuid, new_role public.user_role)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if target = (select auth.uid()) then raise exception 'Je kan je eigen rol niet wijzigen'; end if;
  update public.profiles set role = new_role where id = target;
end;
$$;

-- Organizer approval (replaces the phase 3 version). On approval, a request for an organizer that already
-- exists without an owner (e.g. created from an earlier submission) is merged into that organizer.
-- On rejection the organizer role is taken back when it was the person's only organizer.
create or replace function public.admin_review_organizer(org uuid, decision public.approval_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  req public.organizers;
  existing uuid;
begin
  perform public.require_admin();
  select * into req from public.organizers where id = org;
  if req.id is null then raise exception 'Organisator niet gevonden'; end if;

  if decision = 'approved' and req.status <> 'approved' and req.owner_id is not null then
    select o.id into existing from public.organizers o
    where o.id <> org and o.status = 'approved' and o.owner_id is null
      and (lower(o.name) = lower(req.name) or o.slug = public.slugify(req.name))
    limit 1;
    if existing is not null then
      update public.organizers o set
        owner_id = req.owner_id,
        description = coalesce(o.description, req.description),
        logo_url = coalesce(o.logo_url, req.logo_url),
        website_url = coalesce(o.website_url, req.website_url),
        instagram = coalesce(o.instagram, req.instagram),
        facebook = coalesce(o.facebook, req.facebook),
        reviewed_by = (select auth.uid()), reviewed_at = now()
      where o.id = existing;
      update public.events set organizer_id = existing where organizer_id = org;
      update public.event_submissions set organizer_id = existing where organizer_id = org;
      delete from public.organizers where id = org;
      -- The request may have held the clean page address ("naam" instead of "naam-2").
      update public.organizers o set slug = public.slugify(o.name)
      where o.id = existing and public.slugify(o.name) <> ''
        and not exists (select 1 from public.organizers x where x.slug = public.slugify(o.name));
      org := existing;
    end if;
  end if;

  update public.organizers
  set status = decision, reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = org;
  if decision = 'approved' then
    update public.profiles p set role = 'organizer'
    from public.organizers o
    where o.id = org and p.id = o.owner_id and p.role = 'user';
  else
    update public.profiles p set role = 'user'
    from public.organizers o
    where o.id = org and p.id = o.owner_id and p.role = 'organizer'
      and not exists (select 1 from public.organizers o2 where o2.owner_id = p.id and o2.status = 'approved');
  end if;
end;
$$;

-- Admins may change an organizer's page address and owner too.
create or replace function public.admin_update_organizer(org uuid, new_slug text, new_owner_email text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  perform public.require_admin();
  if nullif(trim(new_owner_email), '') is not null then
    select id into v_owner from auth.users where lower(email) = lower(trim(new_owner_email));
    if v_owner is null then raise exception 'Geen account gevonden met dat e-mailadres'; end if;
  end if;
  update public.organizers set
    slug = coalesce(nullif(public.slugify(new_slug), ''), slug),
    owner_id = case when nullif(trim(new_owner_email), '') is null then owner_id else v_owner end
  where id = org;
  if v_owner is not null then
    update public.profiles p set role = 'organizer'
    from public.organizers o where o.id = org and o.status = 'approved' and p.id = v_owner and p.role = 'user';
  end if;
end;
$$;

-- Numbers for the dashboard.
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  perform public.require_admin();
  select jsonb_build_object(
    'upcoming_events', (select count(*) from public.events where status = 'published' and starts_at > now() and not is_demo),
    'published_events', (select count(*) from public.events where status = 'published' and not is_demo),
    'demo_events', (select count(*) from public.events where is_demo),
    'featured_events', (select count(*) from public.events where featured and status = 'published' and starts_at > now()),
    'pending_submissions', (select count(*) from public.event_submissions where status = 'pending'),
    'pending_organizers', (select count(*) from public.organizers where status = 'pending'),
    'organizers', (select count(*) from public.organizers where status = 'approved' and not is_demo),
    'users', (select count(*) from public.profiles),
    'users_30d', (select count(*) from public.profiles where created_at > now() - interval '30 days'),
    'artists', (select count(*) from public.artists where not is_demo),
    'favorites', (select count(*) from public.favorites),
    'follows', (select count(*) from public.artist_follows),
    'views_7d', (select count(*) from public.event_views where viewed_at > now() - interval '7 days'),
    'views_30d', (select count(*) from public.event_views where viewed_at > now() - interval '30 days'),
    'submissions_30d', (select count(*) from public.event_submissions where created_at > now() - interval '30 days'),
    'top_events', coalesce((
      select jsonb_agg(t order by t.views desc) from (
        select e.slug, e.name, e.starts_at, count(v.id)::int as views,
               (select count(*) from public.favorites f where f.event_id = e.id)::int as saves
        from public.events e join public.event_views v on v.event_id = e.id
        where v.viewed_at > now() - interval '30 days'
        group by e.id order by views desc limit 10) t), '[]'::jsonb),
    'views_per_day', coalesce((
      select jsonb_agg(d order by d.day) from (
        select to_char(date_trunc('day', viewed_at at time zone 'Europe/Brussels'), 'YYYY-MM-DD') as day, count(*)::int as views
        from public.event_views where viewed_at > now() - interval '14 days'
        group by 1) d), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- Admins can see and remove submission images too (covered by "media: admin").

revoke execute on function public.admin_approve_submission(uuid, text) from public, anon;
revoke execute on function public.admin_reject_submission(uuid, text) from public, anon;
revoke execute on function public.admin_save_event(jsonb, uuid, uuid) from public, anon;
revoke execute on function public.find_event_duplicates(text, timestamptz, text, text, uuid) from public, anon;
revoke execute on function public.admin_duplicate_pairs() from public, anon;
revoke execute on function public.admin_list_users() from public, anon;
revoke execute on function public.admin_update_organizer(uuid, text, text) from public, anon;
revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.set_user_role(uuid, public.user_role) from public, anon;
revoke execute on function public.admin_review_organizer(uuid, public.approval_status) from public, anon;
grant execute on function public.admin_approve_submission(uuid, text) to authenticated;
grant execute on function public.admin_reject_submission(uuid, text) to authenticated;
grant execute on function public.admin_save_event(jsonb, uuid, uuid) to authenticated;
grant execute on function public.find_event_duplicates(text, timestamptz, text, text, uuid) to authenticated;
grant execute on function public.admin_duplicate_pairs() to authenticated;
grant execute on function public.admin_list_users() to authenticated;
grant execute on function public.admin_update_organizer(uuid, text, text) to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.set_user_role(uuid, public.user_role) to authenticated;
grant execute on function public.admin_review_organizer(uuid, public.approval_status) to authenticated;
