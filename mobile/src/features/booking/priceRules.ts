/** Time-based prices (screen 45). Money in whatever unit the caller uses; the highest-priority matching rule wins (§6.1). */
export type PriceRule = { days: number[]; from: number; to: number; price: number; priority?: number };

/** `weekday` 1 = Monday … 7 = Sunday; `hour` is the slot's start hour. */
export function priceAt(base: number, rules: PriceRule[] | undefined, weekday: number, hour: number): number {
  const match = (rules ?? [])
    .filter((r) => r.days.includes(weekday) && hour >= r.from && hour < r.to)
    .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))[0];
  return match ? match.price : base;
}

/** Monday = 1 … Sunday = 7 for a local "YYYY-MM-DD". */
export function isoWeekday(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() || 7;
}

/** One price per hour of a booking. */
export function hourlyPrices(base: number, rules: PriceRule[] | undefined, dateKey: string, startHour: number, hours: number): number[] {
  const weekday = isoWeekday(dateKey);
  return Array.from({ length: hours }, (_, i) => priceAt(base, rules, weekday, startHour + i));
}
