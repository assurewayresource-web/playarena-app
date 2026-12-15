'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { useT } from '@/i18n';
import { LIVE } from '@/lib/backend/config';
import { setDemoActor } from '@/lib/backend/demo';
import { maskMobile } from '@/lib/bookingText';
import { initials } from '@/lib/format';
import { useLive } from '@/lib/live';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';

import { Icon, type IconName } from '../Icon';
import { LanguageSwitch } from '../SiteHeader';
import { ButtonLink, Card } from '../ui';

type Item = { href: string; key: string; icon: IconName };

/** Sidebar of web pages 29–38. Support and Activity log are extra pages the app also has (support inbox, audit log). */
const GROUPS: { key: string; items: Item[] }[] = [
  {
    key: 'web.admin.groupManage',
    items: [
      { href: '/admin', key: 'admin.overview', icon: 'chart' },
      { href: '/admin/find', key: 'admin.findBooking', icon: 'search' },
      { href: '/admin/bookings', key: 'web.admin.bookings', icon: 'ticket' },
      { href: '/admin/support', key: 'web.admin.supportNav', icon: 'inbox' },
    ],
  },
  {
    key: 'web.admin.groupSetUp',
    items: [
      { href: '/admin/venues', key: 'admin.locationsVenues', icon: 'building' },
      { href: '/admin/courts', key: 'admin.sportsCourts', icon: 'court' },
      { href: '/admin/pricing', key: 'admin.pricing', icon: 'rupee' },
      { href: '/admin/rules', key: 'admin.rules', icon: 'sliders' },
      { href: '/admin/blocks', key: 'admin.holidays', icon: 'calendar' },
      { href: '/admin/coupons', key: 'admin.coupons', icon: 'tag' },
      { href: '/admin/tournaments', key: 'web.admin.tournaments', icon: 'trophy' },
    ],
  },
  {
    key: 'web.admin.groupReports',
    items: [
      { href: '/admin/reports', key: 'admin.reports', icon: 'file' },
      { href: '/admin/activity', key: 'web.admin.activity', icon: 'history' },
    ],
  },
];

const isActive = (path: string, href: string) => (href === '/admin' ? path === '/admin' : path === href || path.startsWith(`${href}/`));

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useT();
  const path = usePathname();
  const router = useRouter();
  const user = useSession((s) => s.user);
  const signOut = useSession((s) => s.signOut);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const name = profile?.fullName || user?.displayName || user?.email || '';
  return (
    <nav aria-label={t('web.admin.navLabel')} className="flex h-full flex-col">
      <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5 px-2 pb-5">
        <Image src="/images/tn-emblem.png" alt="" width={36} height={36} className="size-9" />
        <span>
          <span className="block text-[17px] font-extrabold leading-tight">PlayArena</span>
          <span className="inline-block rounded-full bg-ink px-2 text-[11px] font-bold text-white">{t('admin.badge')}</span>
        </span>
      </Link>
      <div className="flex-1 overflow-y-auto">
        {GROUPS.map((g) => (
          <div key={g.key} className="mb-3">
            <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted2">{t(g.key)}</p>
            <ul className="flex flex-col gap-0.5">
              {g.items.map((it) => {
                const on = isActive(path, it.href);
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      onClick={onNavigate}
                      aria-current={on ? 'page' : undefined}
                      className={`flex items-center gap-3 rounded-xl px-2.5 py-2 text-[14px] font-semibold ${on ? 'bg-primary50 text-primary' : 'text-ink2 hover:bg-bg2'}`}
                    >
                      <Icon name={it.icon} size={18} />
                      {t(it.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line pt-3">
        <Link href="/home" onClick={onNavigate} className="flex items-center gap-3 rounded-xl px-2.5 py-2 text-[14px] font-semibold text-ink2 hover:bg-bg2">
          <Icon name="swap" size={18} />
          {t('web.admin.switchToCustomer')}
        </Link>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            signOut();
            router.replace('/');
          }}
          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-[14px] font-semibold text-error hover:bg-error-bg"
        >
          <Icon name="logout" size={18} />
          {t('web.nav.signOut')}
        </button>
        <div className="mt-2 flex items-center gap-2.5 px-2.5 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary50 text-[13px] font-bold text-primary">{initials(name || 'A')}</span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-bold">{name}</span>
            <span className="block truncate text-[12px] text-muted">{user?.phoneNumber ? maskMobile(user.phoneNumber) : user?.email}</span>
          </span>
        </div>
      </div>
    </nav>
  );
}

/**
 * Admin area (web pages 29–38). Only people the database calls admins (`is_admin()`, the `admins` table — the same
 * list the app uses) see it; the database refuses admin reads and writes from anyone else anyway.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const isAdmin = useLive((s) => s.isAdmin);
  const [menu, setMenu] = useState(false);
  const path = usePathname();

  useEffect(() => {
    if (!LIVE && user) setDemoActor(user.uid);
  }, [user]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMenu(false), [path]);

  if (!user)
    return (
      <Gate title={t('web.admin.signInTitle')} body={t('web.admin.signInBody')}>
        <ButtonLink href="/signin">{t('web.admin.signIn')}</ButtonLink>
      </Gate>
    );
  if (isAdmin === null)
    return (
      <div aria-busy="true" className="flex min-h-dvh items-center justify-center text-muted">
        {t('web.admin.checking')}
      </div>
    );
  if (!isAdmin)
    return (
      <Gate title={t('web.admin.deniedTitle')} body={t('web.admin.deniedBody')}>
        <ButtonLink href="/home">{t('web.admin.switchToCustomer')}</ButtonLink>
      </Gate>
    );

  return (
    <div className="min-h-dvh bg-bg3 lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-[250px] shrink-0 border-r border-line bg-white px-3 py-5 lg:block">
        <Sidebar />
      </aside>
      <div className="flex items-center gap-3 border-b border-line bg-white px-4 py-3 lg:hidden">
        <button type="button" onClick={() => setMenu(true)} aria-label={t('web.admin.openMenu')} aria-expanded={menu} className="rounded-lg p-1.5 hover:bg-bg2">
          <Icon name="menu" size={22} />
        </button>
        <span className="flex-1 font-extrabold">
          PlayArena <span className="ml-1 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">{t('admin.badge')}</span>
        </span>
        <LanguageSwitch compact />
      </div>
      {menu && (
        <div className="fixed inset-0 z-50 bg-ink/40 lg:hidden" onClick={() => setMenu(false)}>
          <div role="dialog" aria-modal="true" aria-label={t('web.admin.navLabel')} onClick={(e) => e.stopPropagation()} className="h-full w-[270px] bg-white px-3 py-5">
            <Sidebar onNavigate={() => setMenu(false)} />
          </div>
        </div>
      )}
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8">
        <div className="mb-4 hidden justify-end lg:flex">
          <LanguageSwitch />
        </div>
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>
    </div>
  );
}

function Gate({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg3 p-4">
      <Card className="max-w-md p-8 text-center">
        <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-bg2 text-ink2">
          <Icon name="lock" size={22} />
        </span>
        <h1 className="text-xl font-extrabold">{title}</h1>
        <p className="mt-2 text-[15px] text-muted">{body}</p>
        <div className="mt-5 flex justify-center">{children}</div>
      </Card>
    </div>
  );
}
