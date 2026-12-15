'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { useT } from '@/i18n';
import { formatE164, initials } from '@/lib/format';
import { CITY, getLocation } from '@/lib/location/catalog';
import { useProfileStore } from '@/stores/profile';
import { useLive } from '@/lib/live';
import { useSession } from '@/stores/session';
import { useNotifications } from '@/stores/notifications';
import { useSettings } from '@/stores/settings';

import { Icon, type IconName } from './Icon';
import { NOTICE_ICONS, useNoticeFeed, useNoticeText, useRelativeTime } from './Notices';
import { ButtonLink } from './ui';

export const NAV: { href: string; key: string; icon: IconName }[] = [
  { href: '/home', key: 'web.nav.home', icon: 'home' },
  { href: '/search', key: 'web.nav.explore', icon: 'search' },
  { href: '/bookings', key: 'web.nav.bookings', icon: 'ticket' },
];

/** Which top-level section a path belongs to (venue and booking pages live under Explore, like the app). */
export function activeSection(pathname: string): string | null {
  if (pathname.startsWith('/home')) return '/home';
  if (/^\/(search|sport|venue|book)(\/|$)/.test(pathname)) return '/search';
  if (/^\/(bookings|booking)(\/|$)/.test(pathname)) return '/bookings';
  return null;
}

/** `compact`: the word mark hides on very narrow phones so the signed-in top bar still fits. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight">
      <Image src="/images/tn-emblem.png" alt="" width={36} height={36} className="size-9" priority />
      <span className={compact ? 'max-[400px]:hidden' : undefined}>PlayArena</span>
    </span>
  );
}

export function LanguageSwitch({ compact = false }: { compact?: boolean }) {
  const { t, lang } = useT();
  const setLanguage = useSettings((s) => s.setLanguage);
  const options = [
    { value: 'en', label: 'EN' },
    { value: 'ta', label: compact ? 'த' : 'தமிழ்' },
  ] as const;
  return (
    <div role="radiogroup" aria-label={t('web.nav.language')} className="flex rounded-full border border-line2 p-[3px] text-[13px] font-semibold">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={lang === o.value}
          lang={o.value}
          onClick={() => setLanguage(o.value)}
          className={`rounded-full px-2.5 py-1 ${lang === o.value ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Open/close state for a top-bar pop-up; closes on a click outside or Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

const MENU_ITEMS: { href: string; key: string; icon: IconName }[] = [
  { href: '/account', key: 'web.nav.account', icon: 'user' },
  { href: '/bookings', key: 'web.nav.bookings', icon: 'ticket' },
  { href: '/account/favourites', key: 'web.account.menu.favourites', icon: 'heart' },
  { href: '/account/payments', key: 'web.account.menu.payments', icon: 'file' },
  { href: '/account/settings', key: 'web.account.menu.settings', icon: 'cog' },
  { href: '/account/help', key: 'web.account.menu.help', icon: 'phone' },
];

function AccountMenu({ name, phone }: { name: string; phone: string | null }) {
  const { t } = useT();
  const router = useRouter();
  const signOut = useSession((s) => s.signOut);
  const isAdmin = useLive((s) => s.isAdmin);
  const { open, setOpen, ref } = usePopover();

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('web.nav.menu')}
        onClick={() => setOpen((o) => !o)}
        className="flex size-10 items-center justify-center rounded-full bg-primary50 text-sm font-bold text-primary"
      >
        {initials(name) || <Icon name="user" size={18} />}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-40 w-64 rounded-2xl border border-line2 bg-white p-2 shadow-xl">
          <div className="px-3 py-2.5">
            <div className="truncate font-bold">{name}</div>
            {phone && <div className="text-[12px] text-muted">{formatE164(phone)}</div>}
          </div>
          <div className="my-1 h-px bg-line" />
          {MENU_ITEMS.map((m) => (
            <Link key={m.href} role="menuitem" href={m.href} onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-bg3">
              <Icon name={m.icon} size={17} /> {t(m.key)}
            </Link>
          ))}
          {isAdmin && (
            <>
              <div className="my-1 h-px bg-line" />
              {/* Web page 24: admins (rows in the `admins` table) also see "Switch to admin". */}
              <Link role="menuitem" href="/admin" replace onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-bold text-primary hover:bg-primary50">
                <Icon name="swap" size={17} /> {t('web.nav.switchToAdmin')}
              </Link>
            </>
          )}
          <div className="my-1 h-px bg-line" />
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              signOut();
              router.replace('/');
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-error hover:bg-error-bg"
          >
            <Icon name="logout" size={17} /> {t('web.nav.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

/** Bell with the unread count and the latest few notifications (web page 27 note). */
function Bell({ uid }: { uid: string }) {
  const { t } = useT();
  const router = useRouter();
  const items = useNotifications((s) => s.items);
  const markRead = useNotifications((s) => s.markRead);
  const text = useNoticeText();
  const ago = useRelativeTime();
  const { open, setOpen, ref } = usePopover();
  useNoticeFeed(uid);
  const mine = items.filter((n) => n.uid === uid);
  const unread = mine.filter((n) => !n.read).length;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread ? t('web.notifications.bellUnread', { count: unread }) : t('web.account.menu.notifications')}
        onClick={() => setOpen((o) => !o)}
        className="relative flex size-10 items-center justify-center rounded-full hover:bg-bg3"
      >
        <Icon name="bell" size={21} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>
      {open && (
        <div role="dialog" aria-label={t('web.account.menu.notifications')} className="absolute top-12 right-0 z-40 w-[360px] rounded-2xl max-sm:fixed max-sm:inset-x-3 max-sm:top-[68px] max-sm:w-auto border border-line2 bg-white p-2 shadow-xl">
          <p className="px-3 py-2 font-bold">{t('web.account.menu.notifications')}</p>
          {mine.length === 0 ? (
            <p className="px-3 pb-3 text-[14px] text-muted">{t('web.notifications.empty')}</p>
          ) : (
            mine.slice(0, 4).map((n) => {
              const { title, body } = text(n);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markRead(n.id);
                    setOpen(false);
                    if (n.href) router.push(n.href);
                  }}
                  className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-bg3 ${n.read ? '' : 'bg-primary50/70'}`}
                >
                  <Icon name={NOTICE_ICONS[n.key] ?? 'bell'} size={18} className="mt-0.5 text-primary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-bold">{title}</span>
                    <span className="block truncate text-[12px] text-muted">{body}</span>
                  </span>
                  <span className="shrink-0 text-[11px] text-muted">{ago(n.at)}</span>
                </button>
              );
            })
          )}
          <Link href="/account/notifications" onClick={() => setOpen(false)} className="mt-1 block rounded-lg px-3 py-2.5 text-center text-sm font-bold text-primary hover:bg-bg3">
            {t('web.notifications.seeAll')}
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Top bar on every page. Signed out: logo, language, Sign in / Get started.
 * Signed in: Home · Explore · My bookings, the location (Chennai · Ambattur), language and the account menu.
 * Below the `md` breakpoint the section links move to <BottomTabs>.
 */
export function SiteHeader({ minimal = false }: { minimal?: boolean }) {
  const { t, lang } = useT();
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const location = getLocation(profile?.locationId);
  const section = activeSection(pathname);
  const signedIn = Boolean(user && profile && location);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center gap-2 px-4 sm:gap-4 md:h-[68px] md:gap-5 md:px-8 xl:gap-9">
        <Link href={signedIn ? '/home' : '/'} aria-label="PlayArena">
          <Logo compact={signedIn} />
        </Link>
        {signedIn && (
          <nav aria-label="Main" className="hidden gap-5 text-[15px] font-semibold whitespace-nowrap md:flex lg:gap-7">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={section === n.href ? 'page' : undefined} className={section === n.href ? 'text-primary' : 'text-muted hover:text-ink'}>
                {t(n.key)}
              </Link>
            ))}
          </nav>
        )}
        <div className="flex-1" />
        {signedIn && location && (
          <Link
            href="/location?from=home"
            aria-label={t('web.nav.changeLocation')}
            className="hidden items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm font-semibold whitespace-nowrap hover:bg-bg3 lg:flex"
          >
            <Icon name="pin" size={18} className="text-primary" />
            <span className="font-medium text-muted max-xl:hidden">{CITY[lang]} ·</span>
            {lang === 'ta' ? location.nameTa : location.nameEn}
            <Icon name="down" size={16} />
          </Link>
        )}
        <span className="sm:hidden">
          <LanguageSwitch compact />
        </span>
        <span className="max-sm:hidden">
          <LanguageSwitch />
        </span>
        {user && signedIn && <Bell uid={user.uid} />}
        {user && profile ? (
          <AccountMenu name={profile.fullName} phone={user.phoneNumber} />
        ) : (
          !minimal && (
            // One button: signing in and signing up are the same step (a new number goes on to Create profile).
            <ButtonLink href="/signin" size="sm" className="shrink-0">
              {t('web.nav.signIn')}
            </ButtonLink>
          )
        )}
      </div>
    </header>
  );
}

/** Phone-width section tabs (same three as the app's bottom bar). */
export function BottomTabs() {
  const { t } = useT();
  const section = activeSection(usePathname());
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-line bg-white md:hidden print:hidden">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          aria-current={section === n.href ? 'page' : undefined}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-semibold ${section === n.href ? 'text-primary' : 'text-muted'}`}
        >
          <Icon name={n.icon} size={22} />
          {t(n.key)}
        </Link>
      ))}
    </nav>
  );
}
