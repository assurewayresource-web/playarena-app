import type { Metadata } from 'next';

import { ProfileDetails } from '@/components/pages/ProfileDetails';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Create profile' };

/** Web page 3 — Create profile, step 1 of 2 (app screen 6 + gender). */
export default function Page() {
  return <ProfileDetails />;
}
