-- Raves.be: the importer can fill in the line-up of imported events that are already on the
-- site but have none yet. Unknown DJ's are added to the DJ list. Safe to run more than once.
create or replace function public.import_set_lineup(p_event uuid, p_names text[])
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_name text;
  v_artist uuid;
  v_pos integer := 0;
begin
  if exists (select 1 from public.event_artists where event_id = p_event) then return 0; end if;
  foreach v_name in array coalesce(p_names, '{}') loop
    v_name := trim(v_name);
    continue when v_name = '' or public.slugify(v_name) = '';
    select id into v_artist from public.artists where slug = public.slugify(v_name);
    if v_artist is null then
      insert into public.artists (slug, name) values (public.slugify(v_name), left(v_name, 120)) returning id into v_artist;
    end if;
    insert into public.event_artists (event_id, artist_id, position) values (p_event, v_artist, v_pos)
    on conflict do nothing;
    v_pos := v_pos + 1;
    exit when v_pos >= 40;
  end loop;
  return v_pos;
end;
$$;
revoke execute on function public.import_set_lineup(uuid, text[]) from public, anon, authenticated;
grant execute on function public.import_set_lineup(uuid, text[]) to service_role;
