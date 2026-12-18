-- Raves.be: public profiles for the Rave Wallpaper QR code.
-- Every account gets a unique username (raves.be/profiel/<username>). A profile is PRIVATE by
-- default: only when the owner switches "Profiel openbaar" on, visitors can see the name, photo and
-- followed DJ's. A private or unknown profile returns nothing at all. Safe to run more than once.

alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists is_public boolean not null default false;

-- 3 to 24 characters: lowercase letters, digits and dashes, not starting or ending with a dash.
alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (username is null or username ~ '^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$');
create unique index if not exists profiles_username_key on public.profiles (username);

-- A free username based on `base` ("naam", "naam-2", ...). Bases that are too short become "raver-1234".
create or replace function public.free_username(base text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  s text := trim(both '-' from left(public.slugify(base), 18));
  candidate text;
  n int := 1;
begin
  if s is null or length(s) < 3 then
    s := 'raver';
    candidate := s || '-' || (1000 + floor(random() * 9000))::int;
  else
    candidate := s;
  end if;
  while exists (select 1 from public.profiles p where p.username = candidate) loop
    n := n + 1;
    candidate := s || '-' || case when n < 10 then n::text else (1000 + floor(random() * 9000))::int::text end;
  end loop;
  return candidate;
end;
$$;
revoke execute on function public.free_username(text) from public, anon, authenticated;

-- The starting username must never reveal (part of) the e-mail address: when the display name is
-- still the default (the part before the @), use "raver-1234" instead.
create or replace function public.default_username(p_id uuid, p_display_name text)
returns text language sql volatile security definer set search_path = '' as $$
  select public.free_username(
    case
      when p_display_name is null then null
      when exists (select 1 from auth.users u where u.id = p_id and lower(split_part(u.email, '@', 1)) = lower(p_display_name)) then null
      else p_display_name
    end
  );
$$;
revoke execute on function public.default_username(uuid, text) from public, anon, authenticated;

create or replace function public.profiles_fill_username()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.username is null then
    new.username := public.default_username(new.id, new.display_name);
  else
    new.username := lower(trim(new.username));
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_fill_username on public.profiles;
create trigger profiles_fill_username before insert or update of username on public.profiles
  for each row execute function public.profiles_fill_username();

-- Existing accounts get a username now (one by one, so they never collide).
do $$
declare r record;
begin
  for r in select id, display_name from public.profiles where username is null order by created_at loop
    update public.profiles set username = public.default_username(r.id, r.display_name) where id = r.id;
  end loop;
end;
$$;

-- Users may change their own username and the public switch (plus the columns they already could).
grant update (display_name, avatar_url, city, username, is_public) on public.profiles to authenticated;

-- What a visitor sees on raves.be/profiel/<username>. Null when the profile is private or unknown,
-- so nobody can tell the two apart. Never returns e-mail, city or role.
create or replace function public.get_public_profile(p_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'username', p.username,
    'display_name', p.display_name,
    'avatar_url', p.avatar_url,
    'member_since', p.created_at,
    'artists', coalesce((
      select jsonb_agg(jsonb_build_object('slug', a.slug, 'name', a.name, 'photo_url', a.photo_url) order by a.name)
      from public.artist_follows f
      join public.artists a on a.id = f.artist_id
      where f.user_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  where p.username = lower(trim(p_username)) and p.is_public;
$$;
grant execute on function public.get_public_profile(text) to anon, authenticated;
