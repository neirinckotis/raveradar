-- Raves.be: swap a submission with an event that is already on the site (a duplicate where
-- the second submission has more information). The event keeps its page and link (and the
-- people who saved it); its contents are replaced by the submission. The submission that
-- had created that event moves to Afgewezen, so it can be swapped back the same way.
-- Safe to run more than once.

create or replace function public.admin_swap_submission(sub uuid, target uuid)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  s public.event_submissions;
begin
  perform public.require_admin();
  select * into s from public.event_submissions where id = sub for update;
  if s.id is null then raise exception 'Inzending niet gevonden'; end if;
  if s.status = 'approved' and s.event_id = target then raise exception 'Deze inzending staat al online als dit event'; end if;
  if not exists (select 1 from public.events where id = target) then raise exception 'Event bestaat niet meer'; end if;

  perform public.apply_event_payload(s.payload, target, s.organizer_id,
    case when s.source = 'formulier' then 'submission' else s.source end, (select auth.uid()));

  -- Hand-edited genres stay: the nightly genre step skips events changed after its own last run.
  if coalesce((s.payload ->> 'admin_edited')::boolean, false) then
    update public.events set auto_genres_at = now() - interval '1 minute' where id = target;
  end if;

  update public.event_submissions
  set status = 'rejected', review_note = 'Gewisseld met een andere inzending',
      reviewed_by = (select auth.uid()), reviewed_at = now()
  where event_id = target and status = 'approved' and id <> sub;

  update public.event_submissions
  set status = 'approved', event_id = target, review_note = null,
      reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = sub;
  return target;
end;
$$;
revoke execute on function public.admin_swap_submission(uuid, uuid) from public, anon;
grant execute on function public.admin_swap_submission(uuid, uuid) to authenticated;
