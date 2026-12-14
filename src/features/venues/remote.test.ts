import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Venue } from './catalog.ts';
import { mergeCatalog, type VenueRow } from './remote.ts';

const photos = { cover: 1, photos: {}, gallery: [] };
const local = (id: string, listed = false) => ({ id, listed, ...photos, cover: 7, sports: [{}] }) as unknown as Venue;
const row: VenueRow = {
  id: 'hall', ward_id: 'ward-89', name_en: 'Hall', name_ta: 'கூடம்', address_en: 'a', address_ta: 'a', lat: 13, lng: 80,
  indoor: true, opens_at: '09:00:00', closes_at: '22:00:00', amenities: ['parking'], rating_avg: null, rating_count: null, rating_source: null,
  venue_sports: [{
    sport_code: 'badminton', base_price: 15000, max_players: 4, min_age: 8, about_en: '', about_ta: '', included: [],
    courts: [{ number: 1 }, { number: 2 }],
    equipment_items: [{ code: 'racket', name_en: 'Racket', name_ta: 'r', price: 3000, per_player: true }],
  }],
};

test('converts paise, hours and courts, and keeps the bundled photo', () => {
  const [v] = mergeCatalog([local('hall')], [row], photos, false);
  assert.equal(v.sports[0].price, 150);
  assert.equal(v.sports[0].units, 2);
  assert.equal(v.sports[0].equipment[0].price, 30);
  assert.deepEqual([v.opens, v.closes, v.cover, v.rating], [9, 22, 7, undefined]);
});

test('database decides what exists; listed drafts stay only when asked', () => {
  const bundled = [local('gone'), local('academy', true)];
  assert.deepEqual(mergeCatalog(bundled, [row], photos, false).map((v) => v.id), ['hall']);
  assert.deepEqual(mergeCatalog(bundled, [row], photos, true).map((v) => v.id), ['hall', 'academy']);
});
