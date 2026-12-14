import type { Metadata } from 'next';

import { Home } from '@/components/pages/Home';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Home' };

/** Web page 6 — Home (app screens 12 + 13). */
export default function Page() {
  return <Home />;
}
