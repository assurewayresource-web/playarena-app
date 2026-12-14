import type { Metadata } from 'next';

import { BookingCancelled } from '@/components/pages/BookingPages';

export const metadata: Metadata = { title: 'Booking cancelled' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 21 — Cancellation successful (app screen 30). */
export default function Page() {
  return <BookingCancelled />;
}
