-- Raves.be: Otis's genre list (6 groups with their genres). Existing genres keep their id,
-- so events and DJ's keep theirs. Safe to run more than once.
alter table public.genres add column if not exists group_name text check (char_length(group_name) <= 40);

insert into public.genres (slug, name, sort_order, group_name) values
  ('techno', 'Techno', 0, 'Techno'),
  ('hard-techno', 'Hard Techno', 1, 'Techno'),
  ('melodic-techno', 'Melodic Techno', 2, 'Techno'),
  ('industrial-techno', 'Industrial Techno', 3, 'Techno'),
  ('acid-techno', 'Acid Techno', 4, 'Techno'),
  ('minimal-techno', 'Minimal Techno', 5, 'Techno'),
  ('schranz', 'Schranz', 6, 'Techno'),
  ('dark-techno', 'Dark Techno', 7, 'Techno'),
  ('house', 'House', 8, 'House'),
  ('tech-house', 'Tech House', 9, 'House'),
  ('deep-house', 'Deep House', 10, 'House'),
  ('afro-house', 'Afro House', 11, 'House'),
  ('progressive-house', 'Progressive House', 12, 'House'),
  ('bass-house', 'Bass House', 13, 'House'),
  ('hardstyle', 'Hardstyle', 14, 'Harder styles'),
  ('rawstyle', 'Rawstyle', 15, 'Harder styles'),
  ('euphoric-hardstyle', 'Euphoric Hardstyle', 16, 'Harder styles'),
  ('hardcore', 'Hardcore', 17, 'Harder styles'),
  ('uptempo', 'Uptempo', 18, 'Harder styles'),
  ('frenchcore', 'Frenchcore', 19, 'Harder styles'),
  ('gabber', 'Gabber', 20, 'Harder styles'),
  ('industrial-hardcore', 'Industrial Hardcore', 21, 'Harder styles'),
  ('drum-and-bass', 'Drum & Bass', 22, 'Bass music'),
  ('liquid-dnb', 'Liquid DnB', 23, 'Bass music'),
  ('neurofunk', 'Neurofunk', 24, 'Bass music'),
  ('jungle', 'Jungle', 25, 'Bass music'),
  ('uk-garage', 'UK Garage', 26, 'Bass music'),
  ('breakbeat', 'Breakbeat', 27, 'Bass music'),
  ('trance', 'Trance', 28, 'Trance & psychedelic'),
  ('hard-trance', 'Hard Trance', 29, 'Trance & psychedelic'),
  ('progressive-trance', 'Progressive Trance', 30, 'Trance & psychedelic'),
  ('psytrance', 'Psytrance', 31, 'Trance & psychedelic'),
  ('goa-trance', 'Goa Trance', 32, 'Trance & psychedelic'),
  ('electro', 'Electro', 33, 'Underground & other'),
  ('industrial', 'Industrial', 34, 'Underground & other'),
  ('ebm', 'EBM', 35, 'Underground & other'),
  ('downtempo', 'Downtempo', 36, 'Underground & other')
on conflict (slug) do update set sort_order = excluded.sort_order, group_name = excluded.group_name;

-- Genres an admin added that are not in a group yet go under "Underground & other".
update public.genres set group_name = 'Underground & other' where group_name is null;
