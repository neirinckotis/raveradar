-- Raves.be: Ticketmaster (only Dance/Electronic in Antwerpen, Gent, Brussel) as an import source.
-- Switched off until the GitHub secret TICKETMASTER_API_KEY exists. Safe to run more than once.
insert into public.import_sources (name, url, organizer_name, venue, city, province, genres, active, last_error)
values ('Ticketmaster', 'https://www.ticketmaster.be/', null, null, null, null, '{}', false,
        'Uitgeschakeld: nog geen Ticketmaster-sleutel. Maak een gratis developer-account, zet de sleutel als GitHub secret TICKETMASTER_API_KEY en zet deze bron aan.')
on conflict (name) do nothing;
