// Copied from mobile/src/features/admin (same numbers on the app and the website).
import type { AdminBooking } from './stats.ts';

/** Calculations and exports for screen 51. Money in paise; dates are local "YYYY-MM-DD". */
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const localDay = (iso: string) => key(new Date(iso));

export const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;

/** Each day in the range, inclusive. */
export function eachDay(from: string, to: string): string[] {
  const [y, m, d] = from.split('-').map(Number);
  return Array.from({ length: daysBetween(from, to) }, (_, i) => key(new Date(y, m - 1, d + i)));
}

/** Money kept per day: what was paid on the day it was paid, less refunds on the day they were made. */
export function revenueByDay(list: AdminBooking[], from: string, to: string): { date: string; revenue: number }[] {
  const byDay = new Map(eachDay(from, to).map((d) => [d, 0]));
  for (const b of list) {
    const paidOn = localDay(b.created_at);
    if (byDay.has(paidOn)) byDay.set(paidOn, byDay.get(paidOn)! + b.paid);
    if (b.cancelled_at) {
      const refundedOn = localDay(b.cancelled_at);
      if (byDay.has(refundedOn)) byDay.set(refundedOn, byDay.get(refundedOn)! - (b.refund_amount ?? 0));
    }
  }
  return [...byDay].map(([date, revenue]) => ({ date, revenue }));
}

/** Percent of court-hours played per sport. `courtHoursPerDay` is courts × opening hours for that sport. */
export function occupancyBySport(list: AdminBooking[], courtHoursPerDay: Record<string, number>, from: string, to: string) {
  const days = daysBetween(from, to);
  return Object.entries(courtHoursPerDay).map(([sport, perDay]) => {
    const played = list.filter((b) => b.sport_code === sport && b.status === 'confirmed' && b.slot_date >= from && b.slot_date <= to).reduce((n, b) => n + b.hours, 0);
    return { sport, percent: perDay ? Math.min(100, Math.round((played / (perDay * days)) * 100)) : 0 };
  });
}

/** Spreadsheet-safe: quotes, and a leading apostrophe on anything a spreadsheet would run as a formula. */
export const csvCell = (value: string | number | null): string => {
  const text = value === null ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const csv = (rows: (string | number | null)[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
const rupees = (paise: number | null) => ((paise ?? 0) / 100).toFixed(2);

export function bookingsCsv(list: AdminBooking[], venueName: (id: string) => string): string {
  return csv([
    ['Booking ID', 'Status', 'Venue', 'Sport', 'Court', 'Date played', 'Start hour', 'Hours', 'Players', 'Customer', 'Paid (INR)', 'Method', 'Booked on'],
    ...list.map((b) => [b.code, b.status, venueName(b.venue_id), b.sport_code, b.court_no, b.slot_date, b.start_hour, b.hours, b.players, b.customer_name, rupees(b.paid), b.method, localDay(b.created_at)]),
  ]);
}

export function refundsCsv(list: AdminBooking[], venueName: (id: string) => string): string {
  return csv([
    ['Booking ID', 'Venue', 'Cancelled on', 'Cancelled by', 'Paid (INR)', 'Charge (INR)', 'Refund (INR)'],
    ...list
      .filter((b) => b.status === 'cancelled')
      .map((b) => [b.code, venueName(b.venue_id), b.cancelled_at ? localDay(b.cancelled_at) : '', b.cancelled_by ?? '', rupees(b.paid), rupees(b.refund_charge), rupees(b.refund_amount)]),
  ]);
}

/** GST included in what players paid (18%), split into the CGST and SGST halves, per sport. Money kept = paid − refunded. */
export function gstSummary(list: AdminBooking[]) {
  const rows = new Map<string, { sport: string; gross: number; taxable: number; gst: number }>();
  for (const b of list) {
    const kept = b.paid - (b.refund_amount ?? 0);
    if (kept <= 0) continue;
    const row = rows.get(b.sport_code) ?? { sport: b.sport_code, gross: 0, taxable: 0, gst: 0 };
    row.gross += kept;
    rows.set(b.sport_code, row);
  }
  const out = [...rows.values()].map((r) => {
    const taxable = Math.round(r.gross / 1.18 / 100) * 100;
    return { ...r, taxable, gst: r.gross - taxable };
  });
  const total = out.reduce((t, r) => ({ gross: t.gross + r.gross, taxable: t.taxable + r.taxable, gst: t.gst + r.gst }), { gross: 0, taxable: 0, gst: 0 });
  return { rows: out, total, cgst: Math.floor(total.gst / 2), sgst: total.gst - Math.floor(total.gst / 2) };
}
