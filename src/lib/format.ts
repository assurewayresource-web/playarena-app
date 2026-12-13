/** Indian mobile numbers: 10 digits starting 6–9. */
export const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/** Keep only digits, max 10. Strips a pasted +91 / leading 0. */
export function normalizeMobileInput(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length > 10 && digits.startsWith('0')) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/** "9876543210" → "98765 43210" (partial input is formatted as typed). */
export function formatMobile(digits: string): string {
  return digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;
}

export function toE164(digits: string): string {
  return `+91${digits}`;
}

/** "+919876543210" → "+91 98765 43210" */
export function formatE164(e164: string): string {
  const local = e164.replace(/^\+91/, '');
  return `+91 ${formatMobile(local)}`;
}

/** 24 → "00:24" */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/* ---------- Date of birth (screen 6) ---------- */

/** "12061998" → "12 / 06 / 1998" (partial input formatted as typed). */
export function formatDobDigits(digits: string): string {
  const d = digits.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join(' / ');
}

/** "1998-06-12" → "12061998" */
export function isoToDobDigits(iso: string | null | undefined): string {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}${m[2]}${m[1]}` : '';
}

export type DobError = 'dobRequired' | 'dobInvalid' | 'dobFuture' | 'dobRange';

/** Validates DDMMYYYY digits. Returns ISO "YYYY-MM-DD" or an error code. Ages 5–100 accepted. */
export function parseDob(digits: string, today: Date = new Date()): { iso: string } | { error: DobError } {
  if (!digits) return { error: 'dobRequired' };
  if (digits.length !== 8) return { error: 'dobInvalid' };
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { error: 'dobInvalid' };
  }
  const iso = `${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
  const age = ageOn(iso, today);
  if (age < 0) return { error: 'dobFuture' };
  if (age < 5 || age > 100) return { error: 'dobRange' };
  return { iso };
}

/** Whole years between an ISO date and `on` (Asia/Kolkata calendar date is close enough for age checks). */
export function ageOn(iso: string, on: Date = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number);
  let age = on.getFullYear() - y;
  if (on.getMonth() + 1 < m || (on.getMonth() + 1 === m && on.getDate() < d)) age -= 1;
  return age;
}

/** "Karthik Raman" → "KR"; "Priya" → "P"; works for Tamil names (first grapheme of first + last word). */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = Array.from(words[0])[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/* ---------- Hourly slots (§14) ---------- */

const hour12 = (h: number) => ((h + 11) % 12) + 1;
const meridiem = (h: number) => (h % 24 < 12 ? 'AM' : 'PM');

/** 22 → "10 PM" */
export function formatHour(hour: number): string {
  return `${hour12(hour % 24)} ${meridiem(hour)}`;
}

/** (9,1) → "9 – 10 AM", (11,1) → "11 AM – 12 PM", (12,1) → "12 – 1 PM", (18,2) → "6 – 8 PM" */
export function slotRange(startHour: number, hours = 1): string {
  const end = startHour + hours;
  const startSuffix = meridiem(startHour) === meridiem(end) ? '' : ` ${meridiem(startHour)}`;
  return `${hour12(startHour % 24)}${startSuffix} – ${formatHour(end)}`;
}
