import type { Metadata } from 'next';

import { BlocksPage } from '@/components/admin/pages/Blocks';

export const metadata: Metadata = { title: 'Holidays & blocks' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Holidays & blocks (web page 35). */
export default function Page() {
  return <BlocksPage />;
}
