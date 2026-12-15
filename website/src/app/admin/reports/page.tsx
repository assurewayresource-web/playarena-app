import type { Metadata } from 'next';

import { ReportsPage } from '@/components/admin/pages/Reports';

export const metadata: Metadata = { title: 'Reports' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Reports (web page 37). */
export default function Page() {
  return <ReportsPage />;
}
