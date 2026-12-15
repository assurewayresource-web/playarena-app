import type { Metadata } from 'next';

import { FindPage } from '@/components/admin/pages/Find';

export const metadata: Metadata = { title: 'Find booking' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Find booking (web page 30). */
export default function Page() {
  return <FindPage />;
}
