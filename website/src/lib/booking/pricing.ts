/**
 * Price breakdown for the slot picker and Review booking (§6.1). All money is integer paise.
 * TODO(backend): the server `quote` / `create-order` is the source of truth (§5.2 step 4); this is the
 * client preview only and must never be sent to the server as a price.
 */
export const GST_PERCENT = 18;

export type QuoteLine = { unitPrice: number; qty: number };

export type Quote = {
  court: number;
  equipment: number;
  gst: number;
  total: number;
};

const rupees = (paise: number) => Math.round(paise / 100);

/**
 * `pricePerHour` and equipment prices are whole rupees excl. GST.
 * GST is rounded to the nearest rupee so the shown lines always add up to the shown total (§6.1 rounding).
 */
export function quote(pricePerHour: number, hours: number, equipment: QuoteLine[] = []): Quote {
  return quoteHours(Array.from({ length: hours }, () => pricePerHour), equipment);
}

/** Same, with one ₹ price per booked hour (time-based price rules, web page 33). */
export function quoteHours(hourly: number[], equipment: QuoteLine[] = []): Quote {
  const court = hourly.reduce((sum, p) => sum + p, 0) * 100;
  const equip = equipment.reduce((sum, l) => sum + l.unitPrice * l.qty * 100, 0);
  const gst = rupees(((court + equip) * GST_PERCENT) / 100) * 100;
  return { court, equipment: equip, gst, total: court + equip + gst };
}

/** 56600 → "₹566"; 12345600 → "₹1,23,456" (Indian grouping). */
export function formatRupees(paise: number): string {
  const r = String(Math.abs(rupees(paise)));
  const last3 = r.slice(-3);
  const rest = r.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${paise < 0 ? '−' : ''}₹${rest ? `${rest},${last3}` : last3}`;
}
