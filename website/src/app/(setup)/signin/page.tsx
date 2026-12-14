import type { Metadata } from 'next';

import { SignIn } from '@/components/pages/SignIn';

// Browser-only page (reads the session from localStorage): nothing to validate for instant navigation.
export const instant = false;

export const metadata: Metadata = { title: 'Sign in' };

/** Web page 2 — Sign in · verify code (app screens 3 + 4 + 5; language is the top-bar switch). */
export default function Page() {
  return <SignIn />;
}
