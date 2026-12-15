import type { Metadata } from 'next';

import { CouponsPage } from '@/components/admin/pages/Coupons';

export const metadata: Metadata = { title: 'Coupons' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Coupons (web page 36). */
export default function Page() {
  return <CouponsPage />;
}
