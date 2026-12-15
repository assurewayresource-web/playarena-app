import type { Metadata } from 'next';

import { SupportPage } from '@/components/admin/pages/Support';

export const metadata: Metadata = { title: 'Support inbox' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Support inbox (web page app: admin/support). */
export default function Page() {
  return <SupportPage />;
}
