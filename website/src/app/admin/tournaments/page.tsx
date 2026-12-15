import type { Metadata } from 'next';

import { TournamentsPage } from '@/components/admin/pages/Tournaments';

export const metadata: Metadata = { title: 'Tournaments' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Tournaments (web page 38). */
export default function Page() {
  return <TournamentsPage />;
}
