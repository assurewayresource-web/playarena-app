import type { Metadata } from 'next';

import { RefundStatus } from '@/components/pages/BookingPages';

export const metadata: Metadata = { title: 'Refund status' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 22 — Refund status (app screen 31). */
export default function Page() {
  return <RefundStatus />;
}
