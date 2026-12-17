-- Raves.be: genre categories as their own list, so an admin can add, rename, order and remove
-- them in Beheer > Genres. genres.group_name keeps pointing at a category by name.
-- Safe to run more than once.
create table if not exists public.genre_groups (
  id smallint generated always as identity primary key,
  name text not null unique check (char_length(name) between 1 and 40),
  sort_order smallint not null default 0
);
alter table public.genre_groups enable row level security;
drop policy if exists "genre_groups: read" on public.genre_groups;
create policy "genre_groups: read" on public.genre_groups for select to anon, authenticated using (true);
drop policy if exists "genre_groups: admin" on public.genre_groups;
create policy "genre_groups: admin" on public.genre_groups for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select on public.genre_groups to anon, authenticated;
grant insert, update, delete on public.genre_groups to authenticated;
grant all on public.genre_groups to service_role;

insert into public.genre_groups (name, sort_order) values
  ('Techno', 0), ('Harder styles', 1), ('House', 2), ('Trance', 3), ('Drum & Bass', 4), ('Overige elektronische stijlen', 5)
on conflict (name) do nothing;
-- Any other category already in use by a genre.
insert into public.genre_groups (name, sort_order)
select distinct g.group_name, 100 from public.genres g where g.group_name is not null
on conflict (name) do nothing;

-- Renaming a category renames it on its genres too.
create or replace function public.genre_groups_rename() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.name is distinct from old.name then
    update public.genres set group_name = new.name where group_name = old.name;
  end if;
  return new;
end;
$$;
drop trigger if exists genre_groups_rename on public.genre_groups;
create trigger genre_groups_rename after update on public.genre_groups
  for each row execute function public.genre_groups_rename();
