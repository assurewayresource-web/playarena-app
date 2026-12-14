import type { Metadata } from 'next';

import { Search } from '@/components/pages/Search';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Explore' };

/** Web page 8 — Search & results (app screens 15 + 16). Filters live in the URL so results can be shared. */
export default function Page() {
  return <Search />;
}
