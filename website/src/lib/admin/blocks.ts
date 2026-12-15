// Copied from mobile/src/features/admin (same numbers on the app and the website).
/** Which days a block touches (screen 47's calendar). Same rule as the database's `block_covers`. */
export type BlockLike = {
  sport_code: string | null;
  court_no: number | null;
  date_from: string;
  date_to: string | null;
  start_hour: number | null;
  recurrence: 'none' | 'weekly';
  weekday: number | null;
};

export const weekdayOf = (dateKey: string) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() || 7;
};

export function blockOnDate(b: BlockLike, date: string): boolean {
  const from = b.date_from.slice(0, 10);
  if (b.recurrence === 'weekly') return date >= from && (!b.date_to || date <= b.date_to.slice(0, 10)) && weekdayOf(date) === b.weekday;
  return date >= from && date <= (b.date_to ?? b.date_from).slice(0, 10);
}

/** 'closed' = the whole venue, all day; 'partial' = something is blocked. */
export function dayStatus(blocks: BlockLike[], date: string): 'closed' | 'partial' | null {
  const hits = blocks.filter((b) => blockOnDate(b, date));
  if (!hits.length) return null;
  return hits.some((b) => b.sport_code === null && b.court_no === null && b.start_hour === null) ? 'closed' : 'partial';
}
