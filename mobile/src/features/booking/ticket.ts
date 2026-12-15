import type { TFunction } from 'i18next';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Alert, Linking } from 'react-native';

import Downloads from '../../../modules/downloads';
import { bookingHourPrices, getVenueSport, type Venue } from '@/features/venues/catalog';
import { formatE164 } from '@/lib/format';
import type { Booking } from '@/stores/bookings';
import { slotStart } from './cancellation';
import { GST_PERCENT, formatRupees, quote } from './pricing';
import { taxSplit } from './receipt';
import { describeBooking, longDate } from './view';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** "+91 98765 43210" → "+91 ••••• •3210" */
const maskMobile = (e164: string) => formatE164(e164).replace(/\d(?=(?:\s?\d){4})/g, (d, i) => (i < 3 ? d : '•'));

/** §8.3: the ticket PDF (no QR), saved to Downloads. */
export async function downloadTicket(
  b: Booking,
  customer: { name: string; phone: string | null },
  t: TFunction,
  ta: boolean,
) {
  try {
    const d = describeBooking(b, t, ta);
    const sport = getVenueSport(d.venue, b.sport);
    const equipment = b.equipment
      .map((l) => {
        const item = sport?.equipment.find((e) => e.id === l.id);
        return item ? `${ta ? item.nameTa : item.nameEn} × ${l.qty}` : '';
      })
      .filter(Boolean)
      .join(', ');
    const rows: [string, string][] = [
      [t('ticket.venue'), d.venueName],
      [t('ticket.sport'), d.title],
      [t('ticket.date'), d.fullDate],
      [t('ticket.time'), d.range],
      [t('ticket.players'), String(b.players)],
      [t('ticket.equipment'), equipment || '—'],
      [t('ticket.paid'), `${formatRupees(b.paid)} · ${t(`pay.short_${b.method}`)}`],
      [t('ticket.customer'), [customer.name, customer.phone ? maskMobile(customer.phone) : ''].filter(Boolean).join(' · ')],
    ];
    const html = `<html><head><meta charset="utf-8"></head>
<body style="font-family:sans-serif;color:#0B1220;padding:32px">
<h1 style="color:#1D4ED8;margin:0">PlayArena</h1>
<p style="color:#667085;margin:24px 0 4px">${esc(t('ticket.bookingId'))}</p>
<div style="font-size:34px;font-weight:bold;margin-bottom:20px">${esc(b.id)}</div>
<table style="width:100%;border-collapse:collapse">${rows
      .map(
        ([k, v]) =>
          `<tr><td style="padding:10px 0;border-bottom:1px solid #EAECF0;color:#667085">${esc(k)}</td>` +
          `<td style="padding:10px 0;border-bottom:1px solid #EAECF0;text-align:right;font-weight:bold">${esc(v)}</td></tr>`,
      )
      .join('')}</table>
<p style="margin-top:24px;font-weight:bold">${esc(t('ticket.arrive'))}</p>
<p style="color:#667085;font-size:13px">${esc(t('ticket.policy'))}</p>
</body></html>`;
    await savePdf(html, `PlayArena-${b.id}`, t);
  } catch (e) {
    console.warn('PDF failed', e);
    Alert.alert(t('ticket.failedTitle'), t('errors.generic'));
  }
}

/**
 * Renders the HTML to a PDF and saves it to the phone's Downloads folder. Where the app can't do that (Expo Go,
 * iOS, Android 9 and older, or the save failing) it opens the system sheet instead.
 */
async function savePdf(html: string, name: string, t: TFunction) {
  const { uri, base64 } = await Print.printToFileAsync({ html, base64: true });
  const share = () =>
    Sharing.shareAsync(namedCopy(name, base64) ?? uri, { mimeType: 'application/pdf', dialogTitle: `${name}.pdf` });

  let saved: string | null = null;
  try {
    saved = (await Downloads?.save(uri, `${name}.pdf`, 'application/pdf')) ?? null;
  } catch (e) {
    console.warn('Could not save to Downloads', e);
  }
  if (!saved) return share();

  Alert.alert(t('downloads.savedTitle'), t('downloads.savedBody', { name: saved }), [
    { text: t('downloads.share'), onPress: () => void share().catch((e) => console.warn('Share failed', e)) },
    { text: t('downloads.ok') },
  ]);
}

/**
 * Writes the PDF into the app's own cache under `name`. The print folder is not moved or read, because Expo Go
 * doesn't let an app touch files outside its sandbox. null if that fails; the unnamed original is shared instead.
 */
function namedCopy(name: string, base64: string | undefined): string | null {
  if (!base64) return null;
  try {
    const file = new File(Paths.cache, `${name}.pdf`);
    file.create({ overwrite: true });
    file.write(base64, { encoding: 'base64' });
    return file.uri;
  } catch (e) {
    console.warn('Could not name the PDF', e);
    return null;
  }
}

const rupees2 = (paise: number) => `${paise < 0 ? '−' : ''}₹${(Math.abs(paise) / 100).toFixed(2)}`;

/**
 * Payment receipt with the GST split (screen 35). Not a tax invoice until the seller's GSTIN is known (§8.3, open).
 * TODO(owner): add seller name and GSTIN, then title it as a tax invoice.
 */
export async function downloadReceipt(b: Booking, customerName: string, t: TFunction, ta: boolean) {
  try {
    const d = describeBooking(b, t, ta);
    const sport = getVenueSport(d.venue, b.sport);
    const items = b.equipment.flatMap((l) => {
      const item = sport?.equipment.find((e) => e.id === l.id);
      return item ? [{ label: `${ta ? item.nameTa : item.nameEn} × ${l.qty}`, unitPrice: item.price, qty: l.qty }] : [];
    });
    const court = sport ? quote(bookingHourPrices(sport, b.date, b.startHour, b.hours), b.hours).court : 0;
    const split = taxSplit(b.total);
    const lines: [string, string][] = [
      [`${d.title} (${b.hours} × ${formatRupees(court / b.hours)})`, rupees2(court)],
      ...items.map((i): [string, string] => [i.label, rupees2(i.unitPrice * i.qty * 100)]),
      [t('receipt.taxable'), rupees2(split.base)],
      [t('receipt.cgst', { pct: GST_PERCENT / 2 }), rupees2(split.cgst)],
      [t('receipt.sgst', { pct: GST_PERCENT / 2 }), rupees2(split.sgst)],
      [t('receipt.total'), rupees2(b.total)],
      ...(b.discount > 0 ? [[t('receipt.coupon', { code: b.coupon ?? '' }), rupees2(-b.discount)] as [string, string]] : []),
      [t('ticket.paid'), rupees2(b.paid)],
    ];
    const html = `<html><head><meta charset="utf-8"></head>
<body style="font-family:sans-serif;color:#0B1220;padding:32px">
<h1 style="color:#1D4ED8;margin:0">PlayArena</h1>
<h2 style="margin:16px 0 4px">${esc(t('receipt.title'))}</h2>
<p style="color:#667085;margin:0 0 4px">${esc(t('receipt.number', { id: b.id }))}</p>
<p style="color:#667085;margin:0 0 4px">${esc(longDate(new Date(b.createdAt), t, ta))} · ${esc(t(`pay.short_${b.method}`))}</p>
<p style="color:#667085;margin:0 0 20px">${esc([customerName, d.venueName].join(' · '))}</p>
<table style="width:100%;border-collapse:collapse">${lines
      .map(
        ([k, v]) =>
          `<tr><td style="padding:9px 0;border-bottom:1px solid #EAECF0">${esc(k)}</td>` +
          `<td style="padding:9px 0;border-bottom:1px solid #EAECF0;text-align:right">${esc(v)}</td></tr>`,
      )
      .join('')}</table>
<p style="color:#667085;font-size:12px;margin-top:24px">${esc(t('receipt.note'))}</p>
</body></html>`;
    await savePdf(html, `PlayArena-receipt-${b.id}`, t);
  } catch (e) {
    console.warn('PDF failed', e);
    Alert.alert(t('receipt.failedTitle'), t('errors.generic'));
  }
}

/** Opens a pre-filled event in Google Calendar (or the browser), so no calendar permission is needed. */
export function addToCalendar(b: Booking, t: TFunction, ta: boolean) {
  const d = describeBooking(b, t, ta);
  const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const params = [
    ['action', 'TEMPLATE'],
    ['text', `PlayArena · ${d.title}`],
    ['dates', `${stamp(slotStart(b.date, b.startHour))}/${stamp(slotStart(b.date, b.startHour + b.hours))}`],
    ['details', `${t('ticket.bookingId')}: ${b.id}`],
    ['location', d.venueName],
  ];
  void Linking.openURL(
    `https://calendar.google.com/calendar/render?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`,
  );
}

export function openDirections(venue: Venue) {
  if (venue.mapUrl) return void Linking.openURL(venue.mapUrl);
  const destination = venue.listed
    ? encodeURIComponent(`${venue.nameEn}, ${venue.addressEn}`)
    : `${venue.lat},${venue.lng}`;
  void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${destination}`);
}
