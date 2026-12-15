'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { Photo } from '../Photo';

/**
 * The app's admin photo card: a picture with a dark fade, the title in white on it, badges top right and details
 * below. Opens `href`, or runs `onClick`. `dim` greys out hidden, draft and cancelled items.
 */
export function PhotoCard({
  image,
  title,
  badges,
  children,
  href,
  onClick,
  dim,
  label,
  height = 'h-32',
}: {
  image: string;
  title: ReactNode;
  badges?: ReactNode;
  children?: ReactNode;
  href?: string;
  onClick?: () => void;
  dim?: boolean;
  label?: string;
  height?: string;
}) {
  const cls = `group block w-full overflow-hidden rounded-2xl border border-line bg-white text-left transition duration-200 hover:shadow-lg hover:shadow-ink/5 motion-safe:hover:-translate-y-0.5 ${dim ? 'opacity-75' : ''}`;
  const inner = (
    <>
      <span className={`relative flex ${height} items-end overflow-hidden bg-bg2`}>
        <Photo src={image} alt="" fill sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]" />
        <span className="absolute inset-0 bg-gradient-to-b from-transparent from-20% to-ink/85" aria-hidden />
        {badges && <span className="absolute top-2.5 right-2.5 flex gap-1.5">{badges}</span>}
        <span className="relative line-clamp-2 px-4 pb-2.5 text-lg font-bold text-white">{title}</span>
      </span>
      {children && <span className="block px-4 py-3">{children}</span>}
    </>
  );
  if (href)
    return (
      <Link href={href} aria-label={label} className={cls}>
        {inner}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} aria-label={label} className={cls}>
      {inner}
    </button>
  );
}
