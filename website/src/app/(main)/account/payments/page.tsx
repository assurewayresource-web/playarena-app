import type { Metadata } from 'next';

import { PaymentsPage } from '@/components/pages/AccountPages';

export const metadata: Metadata = { title: 'Payments & invoices' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 26 — Payments & invoices (app screen 35). */
export default function Page() {
  return <PaymentsPage />;
}
