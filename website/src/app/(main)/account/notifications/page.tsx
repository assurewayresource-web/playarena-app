import type { Metadata } from 'next';

import { NotificationsPage } from '@/components/pages/AccountPages';

export const metadata: Metadata = { title: 'Notifications' };

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

/** Web page 27 — Notifications (app screen 36). */
export default function Page() {
  return <NotificationsPage />;
}
