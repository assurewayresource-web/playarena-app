import type { Metadata } from 'next';

import { RulesPage } from '@/components/admin/pages/Rules';

export const metadata: Metadata = { title: 'Booking rules' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Booking rules (web page 34). */
export default function Page() {
  return <RulesPage />;
}
