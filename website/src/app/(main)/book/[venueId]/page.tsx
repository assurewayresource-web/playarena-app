import type { Metadata } from 'next';

import { BookSlot } from '@/components/pages/BookSlot';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Book a slot' };

/** Web page 10 — Book a slot (app screens 19 + 20 on one page). */
export default function Page() {
  return <BookSlot />;
}
