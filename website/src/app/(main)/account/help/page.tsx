import type { Metadata } from 'next';

import { HelpPage } from '@/components/pages/AccountPages';

export const metadata: Metadata = { title: 'Help centre' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 28 — Help centre (app screen 37). */
export default function Page() {
  return <HelpPage />;
}
