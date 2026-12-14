import type { ReactNode } from 'react';

import { AccountShell } from '@/components/pages/AccountPages';

/** Account side menu around web pages 24 – 28. */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
