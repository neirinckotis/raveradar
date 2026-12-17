-- Raves.be: automatic import of events from organizer / club websites.
-- A nightly GitHub Action reads each source and calls import_submit_events() with the secret key.
-- Imported events never go online by themselves: they land in Inzendingen (status pending).
-- Runs after 20261217030000_organizer_only_submissions.sql. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Sources: the agenda pages that are read every night (managed in /admin/bronnen)
-- ---------------------------------------------------------------------------
create table if not exists public.import_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 120),
  url text not null unique check (url ~* '^https?://'),
  organizer_name text check (char_length(organizer_name) <= 120),
  venue text check (char_length(venue) <= 120),
  city text check (char_length(city) <= 60),
  province text,
  genres text[] not null default '{}',
  active boolean not null default true,
  last_run_at timestamptz,
  last_method text,
  last_found integer,
  last_new integer,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists import_sources_updated_at on public.import_sources;
create trigger import_sources_updated_at before update on public.import_sources
  for each row execute function public.set_updated_at();

alter table public.import_sources enable row level security;
drop policy if exists "import_sources: admin" on public.import_sources;
create policy "import_sources: admin" on public.import_sources for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Submissions can come from the importer (no person submitted them)
-- ---------------------------------------------------------------------------
alter table public.event_submissions alter column submitted_by drop not null;
alter table public.event_submissions
  add column if not exists import_source_id uuid references public.import_sources (id) on delete set null,
  add column if not exists external_id text,
  add column if not exists source_url text;
create unique index if not exists event_submissions_external_id_key on public.event_submissions (external_id);

-- ---------------------------------------------------------------------------
-- Called by the importer (service role only). p_items: [{external_id, source_url, payload}]
-- Skips what was imported before, and what already exists on the site (same night and
-- the same name, or the same venue with a similar name). Returns counts.
-- ---------------------------------------------------------------------------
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
          and (extensions.similarity(lower(e.name), lower(p ->> 'name')) > 0.55
               or (l.slug = public.slugify(concat_ws(' ', p ->> 'venue', p ->> 'city'))
                   and extensions.similarity(lower(e.name), lower(p ->> 'name')) > 0.25))
      ) or exists (
        select 1 from public.event_submissions s
        where s.status = 'pending'
          and (s.payload ->> 'starts_at')::timestamptz between v_starts - interval '14 hours' and v_starts + interval '14 hours'
          and extensions.similarity(lower(s.payload ->> 'name'), lower(p ->> 'name')) > 0.55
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
grant select on public.import_sources to service_role;

-- Approve every open import that has no possible duplicate, in one go.
create or replace function public.admin_approve_imports()
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  s record;
  n int := 0;
begin
  perform public.require_admin();
  for s in
    select id, payload from public.event_submissions
    where status = 'pending' and source = 'import' and (payload ->> 'starts_at')::timestamptz > now()
    order by created_at
  loop
    continue when exists (
      select 1 from public.events e join public.locations l on l.id = e.location_id
      where e.starts_at between (s.payload ->> 'starts_at')::timestamptz - interval '20 hours'
                            and (s.payload ->> 'starts_at')::timestamptz + interval '20 hours'
        and e.status not in ('rejected')
        and (extensions.similarity(lower(e.name), lower(s.payload ->> 'name')) > 0.3
             or l.slug = public.slugify(concat_ws(' ', s.payload ->> 'venue', s.payload ->> 'city'))));
    begin
      perform public.admin_approve_submission(s.id, null);
      n := n + 1;
    exception when others then
      null; -- leave it in Inzendingen for a manual look
    end;
  end loop;
  return n;
end;
$$;
revoke execute on function public.admin_approve_imports() from public, anon;
grant execute on function public.admin_approve_imports() to authenticated;

-- Starter list of sources (Otis can switch them off or add more in /admin/bronnen).
insert into public.import_sources (name, url, organizer_name, venue, city, province, genres, active) values
  ('Fuse', 'https://www.fuse.be/events', 'Fuse', 'Fuse', 'Brussel', 'Brussel', '{techno,house}', true),
  ('Recyclart', 'https://www.recyclart.be/', 'Recyclart', 'Recyclart', 'Brussel', 'Brussel', '{}', true),
  ('Kompass Klub', 'https://kompassklub.com/event-list/', 'Kompass Klub', 'Kompass Klub', 'Gent', 'Oost-Vlaanderen', '{techno}', true),
  ('Club Vaag', 'https://www.clubvaag.be/', 'Club Vaag', 'Club Vaag', 'Antwerpen', 'Antwerpen', '{}', true),
  ('Club Carré', 'https://carre.be/agenda/', 'Club Carré', 'Carré', 'Willebroek', 'Antwerpen', '{}', true),
  -- These sites build their agenda with JavaScript or block automatic reading: they need custom work first.
  ('Ampere', 'https://ampere-antwerp.com/program/', 'Ampere', 'Ampere', 'Antwerpen', 'Antwerpen', '{techno}', false),
  ('IKON', 'https://www.ikonantwerp.com/agenda/', 'IKON', 'IKON', 'Antwerpen', 'Antwerpen', '{}', false),
  ('C12', 'https://c12.space/', 'C12', 'C12', 'Brussel', 'Brussel', '{techno}', false),
  ('Mirano', 'https://mirano.club/', 'Mirano', 'Mirano', 'Brussel', 'Brussel', '{}', false)
on conflict (name) do nothing;
