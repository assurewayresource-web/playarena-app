import type { Metadata } from 'next';

import { OverviewPage } from '@/components/admin/pages/Overview';

export const metadata: Metadata = { title: 'Overview' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Overview (web page 29). */
export default function Page() {
  return <OverviewPage />;
}
