-- Raves.be: big rave events (Otis, 2026-12-18). Safe to run more than once.
-- AFAS Dome (ex-Sportpaleis) and Lotto Arena: only parties in a rave genre (techno, harder styles,
-- drum & bass, dubstep, ...), never concerts or other shows. Extrema: one festival a year.
insert into public.import_sources (name, url, organizer_name, venue, city, province, genres, active, last_error) values
  ('AFAS Dome', 'https://www.afas-dome.be/kalender', null, 'AFAS Dome', 'Antwerpen', 'Antwerpen', '{}', true, null),
  ('Lotto Arena', 'https://www.lotto-arena.be/kalender', null, 'Lotto Arena', 'Antwerpen', 'Antwerpen', '{}', true, null),
  ('Extrema', 'https://www.extrema.be/', 'Extrema', 'De Plas', 'Houthalen-Helchteren', 'Limburg', '{}', true, null)
on conflict (name) do update set
  url = excluded.url, organizer_name = excluded.organizer_name, venue = excluded.venue,
  city = excluded.city, province = excluded.province, active = true, last_error = null;
