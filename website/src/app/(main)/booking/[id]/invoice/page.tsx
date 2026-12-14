import type { Metadata } from 'next';

import { InvoicePage } from '@/components/pages/Printables';

export const metadata: Metadata = { title: 'GST invoice' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Printable GST invoice (§8.3), saved as PDF from the browser. */
export default function Page() {
  return <InvoicePage />;
}
