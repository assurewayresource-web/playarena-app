import type { Metadata } from 'next';

import { VenuesPage } from '@/components/admin/pages/Venues';

export const metadata: Metadata = { title: 'Locations & venues' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Locations & venues (web page 31). */
export default function Page() {
  return <VenuesPage />;
}
