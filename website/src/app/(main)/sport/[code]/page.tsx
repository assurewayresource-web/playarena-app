import type { Metadata } from 'next';

import { SportPage } from '@/components/pages/SportPage';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Venues' };

/** Web page 7 — Sport page (app screen 14). */
export default function Page() {
  return <SportPage />;
}
