import type { Metadata } from 'next';

import { MyBookings } from '@/components/pages/MyBookings';

export const metadata: Metadata = { title: 'My bookings' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web pages 17, 18 + 23 — My bookings, empty state, Rate your experience (app screens 26, 27, 32). */
export default function Page() {
  return <MyBookings />;
}
