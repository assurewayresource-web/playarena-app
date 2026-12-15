-- Step 8: puts the sample events players currently see on Home into the database, so Admin → Events lists and manages them.
-- Dates are counted from today, as the app did. Safe to run twice (skips an event that already exists for that venue).
insert into public.events (location_id, venue_id, sport_code, title_en, title_ta, starts_on, status)
select 'ambattur', v.venue_id, v.sport, v.title_en, v.title_ta, current_date + v.days, 'published'
from (values
  ('feathers-badminton-academy', 'badminton',    'Shuttle Cup: Singles',          'இறகுப்பந்து ஒற்றையர் கோப்பை',      4),
  ('yu-chan-badminton-academy',  'badminton',    'Junior Badminton Meet',         'இளையோர் இறகுப்பந்துப் போட்டி',      9),
  ('ace-table-tennis-academy',   'table_tennis', 'Table Tennis Open',             'மேசைப்பந்து திறந்தநிலைப் போட்டி',    11),
  ('bloom-chess-academy',        'chess',        'Rapid Chess Tournament',        'அதிவேக சதுரங்கப் போட்டி',            16),
  ('proelium-sports-studio',     'boxing',       'Beginners’ Boxing Day',         'தொடக்கநிலை குத்துச்சண்டை நாள்',       23),
  ('ward-89-indoor-stadium',     'badminton',    'Ward 89 Badminton Open',        'வார்டு 89 இறகுப்பந்துப் போட்டி',      6),
  ('ambattur-sports-complex',    'chess',        'Junior Chess Day',              'இளையோர் சதுரங்க நாள்',               13),
  ('ambattur-sports-complex',    'table_tennis', 'Table Tennis Doubles League',   'மேசைப்பந்து இரட்டையர் தொடர்',         20)
) as v(venue_id, sport, title_en, title_ta, days)
where exists (select 1 from public.venues x where x.id = v.venue_id)
  and not exists (select 1 from public.events e where e.venue_id = v.venue_id and e.title_en = v.title_en);
