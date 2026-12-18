-- Raves.be: friend requests. A user sends a request to another user (by username); they only
-- become friends once the other person ACCEPTS. Declining, cancelling or removing a friend
-- deletes the row. One row per pair of users, whoever sent it. Safe to run more than once.
-- Needs the public-profile SQL (profiles.username) to have run first.

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (sender_id <> receiver_id)
);
-- One request/friendship per pair, in either direction.
create unique index if not exists friendships_pair_key
  on public.friendships (least(sender_id, receiver_id), greatest(sender_id, receiver_id));
create index if not exists friendships_receiver_idx on public.friendships (receiver_id, status);

alter table public.friendships enable row level security;
-- Read only your own requests/friendships. All writes go through the functions below.
drop policy if exists "friendships: read own" on public.friendships;
create policy "friendships: read own" on public.friendships for select to authenticated
  using ((select auth.uid()) in (sender_id, receiver_id));
revoke insert, update, delete on public.friendships from anon, authenticated;
grant select on public.friendships to authenticated;

-- Send a request to the user with this username. Returns one of:
-- sent | already_sent | incoming (they already asked you: accept it instead) | friends | self | not_found | limit
create or replace function public.send_friend_request(p_username text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid;
  existing public.friendships;
begin
  if me is null then raise exception 'not logged in' using errcode = '42501'; end if;
  select id into them from public.profiles where username = lower(trim(p_username));
  if them is null then return 'not_found'; end if;
  if them = me then return 'self'; end if;

  select * into existing from public.friendships f
  where (f.sender_id = me and f.receiver_id = them) or (f.sender_id = them and f.receiver_id = me);
  if found then
    if existing.status = 'accepted' then return 'friends'; end if;
    if existing.sender_id = me then return 'already_sent'; end if;
    return 'incoming';
  end if;

  -- Simple anti-spam: at most 50 open requests at once.
  if (select count(*) from public.friendships where sender_id = me and status = 'pending') >= 50 then
    return 'limit';
  end if;

  insert into public.friendships (sender_id, receiver_id) values (me, them);
  return 'sent';
end;
$$;

-- Accept (true) or decline (false) a request that was sent TO you. Only the receiver can accept.
create or replace function public.respond_friend_request(p_id uuid, p_accept boolean)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_accept then
    update public.friendships set status = 'accepted', accepted_at = now()
    where id = p_id and receiver_id = auth.uid() and status = 'pending';
  else
    delete from public.friendships where id = p_id and receiver_id = auth.uid() and status = 'pending';
  end if;
  return found;
end;
$$;

-- Cancel your own request, or remove a friend (either side may end a friendship).
create or replace function public.remove_friendship(p_id uuid)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from public.friendships f
  where f.id = p_id
    and ((f.sender_id = auth.uid()) or (f.receiver_id = auth.uid() and f.status = 'accepted'));
  return found;
end;
$$;

-- Everything for "Mijn vrienden": friends, requests to you and your sent requests, with the other
-- person's name, username and photo (never e-mail). profiles RLS only shows your own row, hence
-- security definer.
create or replace function public.get_my_friendships()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', f.id,
      'status', f.status,
      'direction', case when f.sender_id = auth.uid() then 'out' else 'in' end,
      'created_at', f.created_at,
      'accepted_at', f.accepted_at,
      'username', p.username,
      'display_name', p.display_name,
      'avatar_url', p.avatar_url,
      'is_public', p.is_public
    ) order by coalesce(f.accepted_at, f.created_at) desc), '[]'::jsonb)
  from public.friendships f
  join public.profiles p on p.id = case when f.sender_id = auth.uid() then f.receiver_id else f.sender_id end
  where auth.uid() in (f.sender_id, f.receiver_id);
$$;

-- Status between you and the profile with this username (for the button on a public profile):
-- {id, status: none|sent|incoming|friends|self}. Null for anonymous users or unknown usernames.
create or replace function public.get_friend_status(p_username text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select case
    when p.id = auth.uid() then jsonb_build_object('status', 'self')
    when f.id is null then jsonb_build_object('status', 'none')
    when f.status = 'accepted' then jsonb_build_object('id', f.id, 'status', 'friends')
    when f.sender_id = auth.uid() then jsonb_build_object('id', f.id, 'status', 'sent')
    else jsonb_build_object('id', f.id, 'status', 'incoming')
  end
  from public.profiles p
  left join public.friendships f
    on (f.sender_id = auth.uid() and f.receiver_id = p.id) or (f.sender_id = p.id and f.receiver_id = auth.uid())
  where auth.uid() is not null and p.username = lower(trim(p_username));
$$;

revoke execute on function public.send_friend_request(text) from public, anon;
revoke execute on function public.respond_friend_request(uuid, boolean) from public, anon;
revoke execute on function public.remove_friendship(uuid) from public, anon;
revoke execute on function public.get_my_friendships() from public, anon;
revoke execute on function public.get_friend_status(text) from public, anon;
grant execute on function public.send_friend_request(text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.remove_friendship(uuid) to authenticated;
grant execute on function public.get_my_friendships() to authenticated;
grant execute on function public.get_friend_status(text) to authenticated;
