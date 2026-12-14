import type { Language } from '@/lib/profile';

type T = (key: string) => string;

/** "Sat, 12 Dec" — weekday from the app's text (sport.wd0…wd6), month in the page language. */
export function shortDate(d: Date, t: T, lang: Language): string {
  const month = d.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { month: 'short' });
  return `${t(`sport.wd${d.getDay()}`)}, ${d.getDate()} ${month}`;
}

/** "home.morning" / "home.afternoon" / "home.evening" for the greeting. */
export function greetingKey(now: Date): string {
  const hour = now.getHours();
  return hour < 12 ? 'home.morning' : hour < 17 ? 'home.afternoon' : 'home.evening';
}
