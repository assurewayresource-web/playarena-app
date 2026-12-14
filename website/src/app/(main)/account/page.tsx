import type { Metadata } from 'next';

import { AccountHome } from '@/components/pages/AccountPages';

export const metadata: Metadata = { title: 'Account' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 24 — Account (app screen 33). */
export default function Page() {
  return <AccountHome />;
}
