-- Fills the Google Maps link of the five academies that have a real street address (a Maps search for the name and address).
-- The other three venues (Ambattur Community Hall, Ambattur Sports Complex, Ward 89 Indoor Stadium) only have a ward as their address;
-- add their exact Google Maps link in Admin -> Venues -> venue -> Edit details. Safe to run twice; it only fills empty links.
update public.venues v set map_url = x.url from (values
  ('ace-table-tennis-academy', 'https://www.google.com/maps/search/?api=1&query=ACE+Table+Tennis+Academy%2C+1%2C+Shanmugapuram%2C+Surapet%2C+Ambattur%2C+Chennai'),
  ('bloom-chess-academy', 'https://www.google.com/maps/search/?api=1&query=Bloom+Chess+Academy%2C+261%2C+2nd+Avenue%2C+Banu+Nagar%2C+Pudur%2C+Ambattur%2C+Chennai+600053'),
  ('feathers-badminton-academy', 'https://www.google.com/maps/search/?api=1&query=Feathers+Badminton+Academy%2C+2%2C+Vadivelu+Mudali+Street%2C+Venkatapuram%2C+Ambattur%2C+Chennai+600053'),
  ('proelium-sports-studio', 'https://www.google.com/maps/search/?api=1&query=Proelium+Sports+Studio%2C+30%2C+Vadivelu+Mudali+Street%2C+Venkatapuram%2C+Ambattur%2C+Chennai+600053'),
  ('yu-chan-badminton-academy', 'https://www.google.com/maps/search/?api=1&query=Yu-Chan+Badminton+Academy%2C+1%2C+Taluk+Office+Road%2C+Ambattur%2C+Chennai+600058')
) as x(id, url) where v.id = x.id and v.map_url is null;
