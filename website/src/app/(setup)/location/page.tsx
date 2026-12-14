import type { Metadata } from 'next';

import { LocationPicker } from '@/components/pages/LocationPicker';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Your location' };

/** Web page 5 — Select location (app screen 9). The ward screen (10) is removed: Confirm goes to Home. */
export default function Page() {
  return <LocationPicker />;
}
