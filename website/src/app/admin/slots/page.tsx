import type { Metadata } from 'next';

import { SlotsPage } from '@/components/admin/pages/Slots';

export const metadata: Metadata = { title: 'Slots & bookings' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Slots & bookings of one venue (app: admin/venue/slots). */
export default function Page() {
  return <SlotsPage />;
}
