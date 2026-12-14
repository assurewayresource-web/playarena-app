import type { Metadata } from 'next';

import { VenueDetails } from '@/components/pages/VenueDetails';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Venue' };

/** Web page 9 — Venue details (app screens 17 + 18 on one page). */
export default function Page() {
  return <VenueDetails />;
}
