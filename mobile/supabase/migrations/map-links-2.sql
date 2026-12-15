-- Fills the Google Maps link of the last three venues, using the stored coordinates (Community Hall, Sports Complex) and the Elango Nagar location from a LiveChennai report (Ward 89 Indoor Stadium).
-- Replace with exact share links in Admin -> Venues -> venue -> Edit details if the pin is off. Only fills empty links.
update public.venues v set map_url = x.url from (values
  ('ambattur-community-hall', 'https://www.google.com/maps/search/?api=1&query=13.1098,80.1611'),
  ('ambattur-sports-complex', 'https://www.google.com/maps/search/?api=1&query=13.1143,80.1548'),
  ('ward-89-indoor-stadium', 'https://www.google.com/maps/search/?api=1&query=Ward+89+Indoor+Stadium%2C+Elango+Nagar%2C+Ambattur%2C+Chennai')
) as x(id, url) where v.id = x.id and v.map_url is null;
