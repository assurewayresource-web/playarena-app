import Link from 'next/link';

import { buttonClass } from '@/components/ui';

/** Unknown URLs. Rendered on the server, so it uses plain English text. */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-extrabold">Page not found</h1>
      <p className="text-muted">The page you&apos;re looking for doesn&apos;t exist.</p>
      <Link href="/" className={buttonClass('primary', 'md', 'mt-2')}>
        Go to PlayArena
      </Link>
    </main>
  );
}
