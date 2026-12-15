import type { Metadata } from 'next';
import { Suspense } from 'react';

import { AdminShell } from '@/components/admin/AdminShell';
import { BrowserOnly, PageSkeleton } from '@/components/BrowserOnly';
import { LiveSync } from '@/components/LiveSync';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s · Admin · PlayArena' }, robots: { index: false } };

/** Admin pages (web 29–38): browser-only like the signed-in customer pages, behind the admin role. */
export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <LiveSync>
          <AdminShell>{children}</AdminShell>
        </LiveSync>
      </BrowserOnly>
    </Suspense>
  );
}
