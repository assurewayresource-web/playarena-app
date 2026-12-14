import type { Metadata } from 'next';

import { LegalPage } from '@/components/pages/Legal';

export const metadata: Metadata = { title: 'Terms of use' };

export default function Page() {
  return <LegalPage doc="terms" />;
}
