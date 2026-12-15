import type { Metadata } from 'next';

import { CourtsPage } from '@/components/admin/pages/Courts';

export const metadata: Metadata = { title: 'Sports & courts' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Sports & courts (web page 32). */
export default function Page() {
  return <CourtsPage />;
}
