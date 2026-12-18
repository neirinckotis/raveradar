-- Raves.be: nothing is skipped automatically any more. Imports that look like an event that
-- already exists go to Inzendingen too (marked "possible_duplicate", never approved in bulk),
-- so Otis judges every event himself. Rejected submissions can be approved after all.
-- Safe to run more than once.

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

      -- Looks like an event that is already on the site or waiting in Inzendingen?
      -- It still goes to Inzendingen (Otis decides), only marked so it is never approved in bulk.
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
        p := p || '{"possible_duplicate": true}'::jsonb;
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

-- Approve a submission: creates (or, for a change request, updates) the event and publishes it.
-- A rejected submission may be approved after all.
create or replace function public.admin_approve_submission(sub uuid, note text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  s public.event_submissions;
  v_event uuid;
begin
  perform public.require_admin();
  select * into s from public.event_submissions where id = sub for update;
  if s.id is null then raise exception 'Inzending niet gevonden'; end if;
  if s.status = 'approved' then raise exception 'Deze inzending is al goedgekeurd'; end if;
  v_event := public.apply_event_payload(s.payload, s.target_event_id, s.organizer_id,
    case when s.source = 'formulier' then 'submission' else s.source end, (select auth.uid()));
  update public.event_submissions
  set status = 'approved', event_id = v_event, review_note = nullif(trim(note), ''),
      reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = sub;
  return v_event;
end;
$$;

-- Bulk approval: skip anything that might be a duplicate of an event or of another waiting submission.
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
      and coalesce((payload ->> 'possible_duplicate')::boolean, false) = false
    order by created_at
  loop
    continue when exists (
      select 1 from public.events e join public.locations l on l.id = e.location_id
      where e.starts_at between (s.payload ->> 'starts_at')::timestamptz - interval '20 hours'
                            and (s.payload ->> 'starts_at')::timestamptz + interval '20 hours'
        and e.status not in ('rejected')
        and (extensions.similarity(lower(e.name), lower(s.payload ->> 'name')) > 0.3
             or l.slug = public.slugify(concat_ws(' ', s.payload ->> 'venue', s.payload ->> 'city'))));
    continue when exists (
      select 1 from public.event_submissions o
      where o.id <> s.id and o.status = 'pending'
        and (o.payload ->> 'starts_at')::timestamptz between (s.payload ->> 'starts_at')::timestamptz - interval '20 hours'
                                                         and (s.payload ->> 'starts_at')::timestamptz + interval '20 hours'
        and lower(coalesce(o.payload ->> 'city', '')) = lower(coalesce(s.payload ->> 'city', ''))
        and (extensions.similarity(lower(o.payload ->> 'name'), lower(s.payload ->> 'name')) > 0.3
             or public.slugify(concat_ws(' ', o.payload ->> 'venue', o.payload ->> 'city'))
                = public.slugify(concat_ws(' ', s.payload ->> 'venue', s.payload ->> 'city'))));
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

-- Everything that was skipped automatically before (and is still to come) goes back to "Te keuren".
update public.event_submissions
set status = 'pending', review_note = null, reviewed_at = null, reviewed_by = null,
    payload = payload || '{"possible_duplicate": true}'::jsonb
where source = 'import' and status = 'rejected'
  and review_note like 'Automatisch overgeslagen%'
  and (payload ->> 'starts_at')::timestamptz > now();

-- Put a rejected submission back in "Te keuren" (used when Otis edits it without approving yet).
create or replace function public.admin_reopen_submission(sub uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.require_admin();
  update public.event_submissions
  set status = 'pending', review_note = null, reviewed_by = null, reviewed_at = null
  where id = sub and status = 'rejected';
end;
$$;
revoke execute on function public.admin_reopen_submission(uuid) from public, anon;
grant execute on function public.admin_reopen_submission(uuid) to authenticated;
