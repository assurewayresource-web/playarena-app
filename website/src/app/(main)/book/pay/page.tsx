import type { Metadata } from 'next';

import { Payment } from '@/components/pages/Payment';

export const metadata: Metadata = { title: 'Payment' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web pages 12 – 14 — Payment, Apply coupon, Approve UPI payment (app screens 21 – 23). */
export default function Page() {
  return <Payment />;
}
