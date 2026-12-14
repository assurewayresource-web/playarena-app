import type { Metadata } from 'next';

import { ProfileSports } from '@/components/pages/ProfileSports';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Sports you play' };

/** Web page 4 — Create profile, step 2 of 2 (app screen 8). */
export default function Page() {
  return <ProfileSports />;
}
