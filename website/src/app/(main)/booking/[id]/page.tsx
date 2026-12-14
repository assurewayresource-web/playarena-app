import type { Metadata } from 'next';

import { BookingDetails } from '@/components/pages/BookingPages';

export const metadata: Metadata = { title: 'Booking details' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web pages 19 + 20 — Booking details and Cancel booking (app screens 28 + 29). */
export default function Page() {
  return <BookingDetails />;
}
