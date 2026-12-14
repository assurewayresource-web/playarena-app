import { Suspense } from 'react';

import { BrowserOnly, PageSkeleton } from '@/components/BrowserOnly';
import { BottomTabs, SiteHeader } from '@/components/SiteHeader';

/** Signed-in pages: full top bar; bottom tabs on phone widths (like the app). */
export default function MainLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BrowserOnly>
        <SiteHeader />
        <main className="pb-24 md:pb-12">{children}</main>
        <BottomTabs />
      </BrowserOnly>
    </Suspense>
  );
}
