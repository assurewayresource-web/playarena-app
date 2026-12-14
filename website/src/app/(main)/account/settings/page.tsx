import type { Metadata } from 'next';

import { SettingsPage } from '@/components/pages/AccountPages';

export const metadata: Metadata = { title: 'Settings' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 25 — Settings (app screen 34). */
export default function Page() {
  return <SettingsPage />;
}
