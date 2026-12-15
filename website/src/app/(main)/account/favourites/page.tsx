import type { Metadata } from 'next';

import { FavouritesPage } from '@/components/pages/AccountPages';

export const metadata: Metadata = { title: 'Favourites' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Account → Favourites (app: account/favourites; not drawn in the web PDF). */
export default function Page() {
  return <FavouritesPage />;
}
