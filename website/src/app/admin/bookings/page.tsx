import type { Metadata } from 'next';

import { BookingsPage } from '@/components/admin/pages/Bookings';

export const metadata: Metadata = { title: 'Bookings' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Bookings (web page 29 sidebar). */
export default function Page() {
  return <BookingsPage />;
}
