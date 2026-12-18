-- Raves.be: extra import sources (Otis, 2026-12-18). Safe to run more than once.
-- Club websites: TRAUM, Club Wintercircus, C12, Kinky Star (only its DJ nights). Horst is added
-- switched off: Horst Club stopped its club weekends this season.
-- Open agendas: agenda.brussels (no key) and UiTdatabank (off until the GitHub secret
-- UITDATABANK_CLIENT_ID exists).
insert into public.import_sources (name, url, organizer_name, venue, city, province, genres, active, last_error) values
  ('TRAUM', 'https://traumclub.com/', 'TRAUM', 'TRAUM', 'Antwerpen', 'Antwerpen', '{}', true, null),
  ('Club Wintercircus', 'https://www.clubwintercircus.be/', 'Club Wintercircus', 'Club Wintercircus', 'Gent', 'Oost-Vlaanderen', '{}', true, null),
  ('C12', 'https://c12space.com/agenda', 'C12', 'C12', 'Brussel', 'Brussel', '{}', true, null),
  ('Horst', 'https://horstartsandmusic.com/', 'Horst Arts & Music', 'Asiat', 'Vilvoorde', 'Vlaams-Brabant', '{}', false,
   'Uitgeschakeld: Horst Club pauzeert dit seizoen en de website toont geen agenda. Het festival (1x per jaar) voeg je beter zelf toe.'),
  ('Kinky Star', 'https://www.kinkystar.com/en', 'Kinky Star', 'Kinky Star', 'Gent', 'Oost-Vlaanderen', '{}', true, null),
  ('agenda.brussels', 'https://api.agenda.brussels/events', null, null, 'Brussel', 'Brussel', '{}', true, null),
  ('UiTdatabank', 'https://search.uitdatabank.be/events/', null, null, null, null, '{}', false,
   'Uitgeschakeld: nog geen UiTdatabank-sleutel. Vraag een gratis client id aan op platform.publiq.be, zet hem als GitHub secret UITDATABANK_CLIENT_ID en zet deze bron aan.')
on conflict (name) do update set
  url = excluded.url,
  organizer_name = excluded.organizer_name,
  venue = excluded.venue,
  city = excluded.city,
  province = excluded.province,
  active = case when public.import_sources.name in ('UiTdatabank', 'Horst') then public.import_sources.active else true end,
  last_error = case when public.import_sources.name in ('UiTdatabank', 'Horst') then public.import_sources.last_error else null end;
