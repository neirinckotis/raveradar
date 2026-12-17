-- Raves.be: only approved organizers can submit events (for their own organizer).
-- Runs after 20261217020000_phase4.sql. Safe to run more than once.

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
