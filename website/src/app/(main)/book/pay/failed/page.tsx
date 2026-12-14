import type { Metadata } from 'next';

import { PaymentFailed } from '@/components/pages/PaymentFailed';

export const metadata: Metadata = { title: 'Payment failed' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 16 — Payment failed (app screen 25). */
export default function Page() {
  return <PaymentFailed />;
}
