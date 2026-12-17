-- Raves.be: remove all demo data (fictional events, DJ's, organizers and venues).
-- Runs after 20261217040000_import.sql. Safe to run more than once.
delete from public.events where is_demo;
delete from public.artists where is_demo;
delete from public.organizers where is_demo and not exists (select 1 from public.events e where e.organizer_id = organizers.id);
delete from public.locations where is_demo and not exists (select 1 from public.events e where e.location_id = locations.id);
