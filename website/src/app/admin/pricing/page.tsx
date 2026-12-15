import type { Metadata } from 'next';

import { PricingPage } from '@/components/admin/pages/Pricing';

export const metadata: Metadata = { title: 'Pricing' };

// Browser-only page (admin role is checked in the browser, then by the database): nothing to validate for instant navigation.
export const instant = false;

/** Admin — Pricing (web page 33). */
export default function Page() {
  return <PricingPage />;
}
