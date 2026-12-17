-- Raves.be: Ticketmaster (only Dance/Electronic in Antwerpen, Gent, Brussel) as an import source.
-- Needs the GitHub secret TICKETMASTER_API_KEY. Safe to run more than once.
insert into public.import_sources (name, url, organizer_name, venue, city, province, genres, active)
values ('Ticketmaster', 'https://www.ticketmaster.be/', null, null, null, null, '{}', true)
on conflict (name) do nothing;
