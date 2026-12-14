import type { Metadata } from 'next';

import { BookingConfirmed } from '@/components/pages/BookingPages';

export const metadata: Metadata = { title: 'Booking confirmed' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 15 — Booking confirmed (app screen 24). */
export default function Page() {
  return <BookingConfirmed />;
}
