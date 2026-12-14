import type { Metadata } from 'next';

import { TicketPage } from '@/components/pages/Printables';

export const metadata: Metadata = { title: 'Ticket' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Printable ticket (§8.3), saved as PDF from the browser. */
export default function Page() {
  return <TicketPage />;
}
