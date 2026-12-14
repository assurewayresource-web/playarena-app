'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';

import { Icon } from './Icon';

/** Search field that opens /search?q=… (Home, sport page). */
export function SearchBox({ placeholder, className = '' }: { placeholder: string; className?: string }) {
  const { t } = useT();
  const router = useRouter();
  const [q, setQ] = useState('');
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search');
      }}
      className={`flex h-[52px] items-center gap-2.5 rounded-xl border border-line2 bg-white px-4 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary50 ${className}`}
    >
      <Icon name="search" className="text-muted" />
      <input
        type="search"
        aria-label={t('search.placeholder')}
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="h-full flex-1 bg-transparent outline-none placeholder:text-muted"
      />
    </form>
  );
}
