-- Raves.be: more clubs to import (Otis, 2026-12-17). Safe to run more than once.
insert into public.import_sources (name, url, organizer_name, venue, city, province, genres, active) values
  ('Garage Klub', 'https://garageklub.be/event-list/', 'Garage Klub', 'Garage Klub', 'Antwerpen', 'Antwerpen', '{techno}', true),
  ('Chinastraat', 'https://chinastraat.be/', 'Chinastraat', 'Chinastraat', 'Gent', 'Oost-Vlaanderen', '{}', true),
  -- Not readable automatically (yet): kept switched off, with the reason.
  ('UMI', 'https://umibrussels.art/', 'UMI', 'UMI', 'Brussel', 'Brussel', '{techno}', false),
  ('Decadance', 'https://www.decadance.be/', 'Decadance', 'Decadance', 'Gent', 'Oost-Vlaanderen', '{}', false)
on conflict (name) do nothing;

update public.import_sources set active = false, last_error = case name
    when 'Ampere' then 'Website laat geen automatische bezoekers toe (beveiligingscontrole).'
    when 'UMI' then 'Website in opbouw en laat geen automatische bezoekers toe (beveiligingscontrole).'
    when 'Decadance' then 'Website toont geen agenda; tickets enkel via Paylogic, dat automatisch lezen verbiedt.'
  end
where name in ('Ampere', 'UMI', 'Decadance');
-- c12.space turned out to be an unrelated company; C12 has no agenda website of its own.
delete from public.import_sources where name = 'C12' and url = 'https://c12.space/';
