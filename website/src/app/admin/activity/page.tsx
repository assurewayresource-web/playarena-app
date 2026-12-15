import type { Metadata } from 'next';

import { ActivityPage } from '@/components/admin/pages/Activity';

export const metadata: Metadata = { title: 'Activity log' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Activity log (web page brief §13 audit log). */
export default function Page() {
  return <ActivityPage />;
}
