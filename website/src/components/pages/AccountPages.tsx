'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { longDate } from '@/lib/bookingText';
import { formatRupees } from '@/lib/booking/pricing';
import { parseDateKey } from '@/lib/booking/useHold';
import { formatE164, initials } from '@/lib/format';
import { CITY, getLocation } from '@/lib/location/catalog';
import { getVenue } from '@/lib/venues/catalog';
import { deleteRemoteAccount, raiseTicket } from '@/lib/live';
import { useNow } from '@/lib/useNow';
import { bookingPhase, myBookings, refundStage, useBookings } from '@/stores/bookings';
import { useDiscover } from '@/stores/discover';
import { useNotifications, type NoticeKind } from '@/stores/notifications';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { useSettings, type NotifyPref } from '@/stores/settings';
import { useSupport, type TicketTopic } from '@/stores/support';

import { Icon, type IconName } from '../Icon';
import { NOTICE_ICONS, useNoticeText, useRelativeTime } from '../Notices';
import { Field, inputClass, Modal } from '../Overlay';
import { Photo } from '../Photo';
import { Button, ButtonLink, Card, FieldError, Pill, Segmented, Switch } from '../ui';

const MENU: { href: string; key: string; icon: IconName }[] = [
  { href: '/account', key: 'web.account.menu.profile', icon: 'user' },
  { href: '/bookings', key: 'web.nav.bookings', icon: 'ticket' },
  { href: '/account/favourites', key: 'web.account.menu.favourites', icon: 'heart' },
  { href: '/account/payments', key: 'web.account.menu.payments', icon: 'file' },
  { href: '/account/notifications', key: 'web.account.menu.notifications', icon: 'bell' },
  { href: '/account/settings', key: 'web.account.menu.settings', icon: 'cog' },
  { href: '/account/help', key: 'web.account.menu.help', icon: 'phone' },
];

export function useSignOut() {
  const router = useRouter();
  const signOut = useSession((s) => s.signOut);
  return () => {
    signOut();
    router.replace('/');
  };
}

/** Account side menu (web pages 24 – 28); a scrolling row of tabs on phones. */
export function AccountShell({ children }: { children: ReactNode }) {
  const { t } = useT();
  const pathname = usePathname();
  const { user, ready } = useAccess('main');
  const unread = useNotifications((s) => s.items.filter((n) => n.uid === user?.uid && !n.read).length);
  const signOut = useSignOut();
  if (!ready) return null;
  return (
    <div className="mx-auto grid max-w-[1280px] items-start gap-6 px-4 pt-6 md:px-8 lg:grid-cols-[260px_1fr]">
      <nav aria-label={t('web.nav.account')} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0.5 lg:rounded-2xl lg:border lg:border-line lg:bg-white lg:p-2.5">
        {MENU.map((m) => {
          const on = pathname === m.href;
          return (
            <Link
              key={m.href}
              href={m.href}
              aria-current={on ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold whitespace-nowrap ${on ? 'bg-primary50 text-primary' : 'text-ink2 hover:bg-bg3 max-lg:border max-lg:border-line max-lg:bg-white'}`}
            >
              <Icon name={m.icon} size={18} />
              <span className="flex-1">{t(m.key)}</span>
              {m.href === '/account/notifications' && unread > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{unread}</span>}
            </Link>
          );
        })}
        <div className="my-1.5 hidden h-px bg-line lg:block" />
        <button type="button" onClick={signOut} className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold whitespace-nowrap text-error hover:bg-error-bg max-lg:border max-lg:border-line max-lg:bg-white">
          <Icon name="logout" size={18} /> {t('web.nav.signOut')}
        </button>
      </nav>
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </div>
  );
}

function DeleteAccount() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const uid = useSession((s) => s.user?.uid);
  const removeProfile = useProfileStore((s) => s.removeProfile);
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const word = t('web.account.deleteWord');
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="font-bold text-error hover:underline">
        {t('web.account.delete')}
      </button>
      {open && (
        <Modal title={t('web.account.deleteTitle')} onClose={() => setOpen(false)}>
          <p className="text-[14px] text-muted">{t('web.account.deleteBody')}</p>
          {failed && (
            <p role="alert" className="mt-3 rounded-xl bg-error-bg p-3 text-[14px] font-semibold text-error">
              {t('web.account.deleteFailed')}
            </p>
          )}
          <Field label={t('web.account.deleteType', { word })}>
            {(id) => <input id={id} value={typed} onChange={(e) => setTyped(e.target.value)} className={inputClass(false)} autoComplete="off" />}
          </Field>
          <div className="mt-5 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setOpen(false)}>
              {t('web.common.cancel')}
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              disabled={busy || typed.trim().toLowerCase() !== word.toLowerCase()}
              onClick={async () => {
                if (!uid) return;
                // §16: personal data goes; payment records stay, without name or number (`forget_me`, as in the app).
                setBusy(true);
                try {
                  await deleteRemoteAccount(uid);
                } catch {
                  setBusy(false);
                  return setFailed(true);
                }
                removeProfile(uid);
                signOut();
              }}
            >
              {t('web.account.deleteConfirm')}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

/** Web page 24 — Account (app screen 33). */
export function AccountHome() {
  const { t, lang } = useT();
  const { user, profile } = useAccess('main');
  const bookings = useBookings((s) => s.bookings);
  const now = useNow(60_000);
  if (!user || !profile) return null;
  const mine = myBookings(bookings, user.uid);
  const live = mine.filter((b) => b.status === 'confirmed');
  const hoursPlayed = live.filter((b) => bookingPhase(b, now) === 'completed').reduce((n, b) => n + b.hours, 0);
  const fields = [profile.fullName, user.phoneNumber, profile.email, profile.dob, profile.gender, profile.sports.length ? 'x' : ''];
  const completion = Math.round((fields.filter(Boolean).length / fields.length) * 100);
  const contact = [user.phoneNumber ? formatE164(user.phoneNumber) : null, profile.email].filter((c): c is string => Boolean(c));
  const info: [string, string][] = [
    [t('web.account.fullName'), profile.fullName],
    [t('web.account.mobile'), user.phoneNumber ? formatE164(user.phoneNumber) : '—'],
    [t('web.account.email'), profile.email || '—'],
    [t('web.account.dob'), profile.dob ? longDate(parseDateKey(profile.dob), t, lang).replace(/^[^,]+, /, '') : '—'],
    [t('web.account.gender'), profile.gender ? t(`web.account.genders.${profile.gender}`) : '—'],
    [t('web.account.sports'), profile.sports.map((s) => t(`sports.${s}`)).join(', ') || '—'],
  ];

  return (
    <>
      <h1 className="sr-only">{t('web.account.menu.profile')}</h1>
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary50 text-[22px] font-bold text-primary">{initials(profile.fullName)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-extrabold sm:text-2xl">{profile.fullName}</p>
          <p className="text-muted">
            {contact.map((c, i) => (
              <span key={c} className={i === 0 ? "whitespace-nowrap" : "break-all"}>
                {i > 0 && ' · '}
                {c}
              </span>
            ))}
          </p>
        </div>
        <ButtonLink href="/profile?edit=1" variant="outline" size="sm">
          {t('web.account.edit')}
        </ButtonLink>
      </Card>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_auto_auto]">
        <Card className="col-span-2 p-5 sm:col-span-1">
          <div className="flex justify-between font-bold">
            <span>{t('web.account.completion')}</span>
            <span className="text-primary">{completion}%</span>
          </div>
          <div className="my-3 h-2 rounded-full bg-line" role="progressbar" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100} aria-label={t('web.account.completion')}>
            <div className="h-2 rounded-full bg-primary" style={{ width: `${completion}%` }} />
          </div>
          <p className="text-[13px] text-muted">{profile.email ? t('web.account.completeDone') : t('web.account.addEmail')}</p>
        </Card>
        <Card className="flex flex-col sm:min-w-[150px] justify-center p-5">
          <p className="text-muted">{t('web.account.bookings')}</p>
          <p className="text-[32px] font-extrabold">{live.length}</p>
        </Card>
        <Card className="flex flex-col sm:min-w-[150px] justify-center p-5">
          <p className="text-muted">{t('web.account.hours')}</p>
          <p className="text-[32px] font-extrabold">{hoursPlayed}</p>
        </Card>
      </div>
      <Card className="p-5">
        <h2 className="text-lg font-bold">{t('web.account.personal')}</h2>
        <dl className="mt-3 grid gap-4 sm:grid-cols-2">
          {info.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[13px] text-muted">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <p className="text-[13px] text-muted">
        {t('web.account.leave')} <DeleteAccount />
      </p>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <h2 className="bg-bg3 px-5 py-3.5 font-bold">{title}</h2>
      <div className="divide-y divide-line border-t border-line">{children}</div>
    </Card>
  );
}

function Row({ title, sub, children }: { title: ReactNode; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="min-w-0">
        <div className="font-semibold">{title}</div>
        {sub && <p className="text-[13px] text-muted">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

/** Web page 25 — Settings (app screen 34). Location only; the ward setting is gone. */
export function SettingsPage() {
  const { t, lang } = useT();
  const { profile } = useAccess('main');
  const setLanguage = useSettings((s) => s.setLanguage);
  const notify = useSettings((s) => s.notify);
  const toggleNotify = useSettings((s) => s.toggleNotify);
  const location = getLocation(profile?.locationId);
  const prefs: NotifyPref[] = ['reminders', 'refunds', 'slotAlerts', 'offers'];
  return (
    <>
      <h1 className="text-2xl font-extrabold break-words sm:text-[28px]">{t('web.account.menu.settings')}</h1>
      <Section title={t('web.settings.general')}>
        <Row title={t('web.settings.language')} sub={t('web.settings.languageSub')}>
          <Segmented
            label={t('web.settings.language')}
            value={lang}
            onChange={setLanguage}
            options={[
              { value: 'en', label: 'English' },
              { value: 'ta', label: 'தமிழ்' },
            ]}
          />
        </Row>
        <Row title={t('web.settings.location')} sub={location ? `${CITY[lang]} · ${lang === 'ta' ? location.nameTa : location.nameEn}` : '—'}>
          <ButtonLink href="/location?from=account" size="sm" variant="outline">
            {t('web.settings.change')}
          </ButtonLink>
        </Row>
      </Section>
      <Section title={t('web.settings.notifications')}>
        <p className="px-5 pt-3 text-[13px] text-muted">{t('web.settings.pushNote')}</p>
        {prefs.map((p) => (
          <Row key={p} title={t(`web.settings.notify.${p}`)} sub={t(`web.settings.notify.${p}Sub`)}>
            <Switch checked={notify[p]} onChange={() => toggleNotify(p)} label={t(`web.settings.notify.${p}`)} />
          </Row>
        ))}
      </Section>
      <Section title={t('web.settings.legal')}>
        <Link href="/legal/privacy" className="block hover:bg-bg3">
          <Row title={t('web.legal.privacyTitle')}>
            <Icon name="right" size={18} className="text-muted2" />
          </Row>
        </Link>
        <Link href="/legal/terms" className="block hover:bg-bg3">
          <Row title={t('web.legal.termsTitle')}>
            <Icon name="right" size={18} className="text-muted2" />
          </Row>
        </Link>
        <Row title={<DeleteAccount />} sub={t('web.settings.deleteSub')} />
      </Section>
    </>
  );
}

/** Web page 26 — Payments & invoices (app screen 35). */
export function PaymentsPage() {
  const { t, lang } = useT();
  const { user } = useAccess('main');
  const bookings = useBookings((s) => s.bookings);
  const now = useNow(60_000);
  const [range, setRange] = useState<'3m' | 'all'>('3m');
  if (!user) return null;
  const since = range === '3m' ? new Date(now.getFullYear(), now.getMonth() - 3, now.getDate()).getTime() : 0;
  type Line = { at: number; what: string; method: string; amount: number; status: 'paid' | 'processing' | 'refunded'; invoice?: string };
  const lines: Line[] = [];
  for (const b of myBookings(bookings, user.uid)) {
    const method = t(`web.pay.methodShort.${b.method}`);
    lines.push({ at: b.createdAt, what: `${t(`sports.${b.sport}`)} · ${b.id}`, method, amount: b.paid, status: 'paid', invoice: `/booking/${b.id}/invoice` });
    if (b.refund) lines.push({ at: b.refund.initiatedAt, what: `${t('web.payments.refund')} · ${b.refund.id}`, method, amount: b.refund.amount, status: refundStage(b.refund, now) });
  }
  const shown = lines.filter((l) => l.at >= since).sort((a, b) => b.at - a.at);
  const tone = { paid: 'success', processing: 'primary', refunded: 'neutral' } as const;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold break-words sm:text-[28px]">{t('web.account.menu.payments')}</h1>
        <Segmented
          label={t('web.payments.range')}
          value={range}
          onChange={setRange}
          options={[
            { value: '3m', label: t('web.payments.last3') },
            { value: 'all', label: t('web.payments.all') },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <Card className="p-10 text-center text-muted">{t('web.payments.empty')}</Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead className="bg-bg3 text-left text-[12px] text-muted">
              <tr>
                {['date', 'booking', 'method', 'amount', 'status', 'invoice'].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-semibold">
                    {t(`web.payments.cols.${h}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((l) => (
                <tr key={`${l.what}-${l.at}`}>
                  <td className="px-4 py-3 whitespace-nowrap text-muted">{longDate(new Date(l.at), t, lang).replace(/^[^,]+, /, '')}</td>
                  <td className="px-4 py-3 font-semibold">{l.what}</td>
                  <td className="px-4 py-3">{l.method}</td>
                  <td className="px-4 py-3 font-bold">{formatRupees(l.amount)}</td>
                  <td className="px-4 py-3">
                    <Pill tone={tone[l.status]}>{t(`web.payments.status.${l.status}`)}</Pill>
                  </td>
                  <td className="px-4 py-3">
                    {l.invoice ? (
                      <Link href={l.invoice} className="inline-flex items-center gap-1 font-bold text-primary hover:underline">
                        <Icon name="download" size={16} /> PDF
                      </Link>
                    ) : (
                      <span className="text-muted2">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <p className="text-[13px] text-muted">{t('web.payments.note')}</p>
    </>
  );
}

/** Web page 27 — Notifications (app screen 36). */
export function NotificationsPage() {
  const { t } = useT();
  const router = useRouter();
  const { user } = useAccess('main');
  const items = useNotifications((s) => s.items);
  const markRead = useNotifications((s) => s.markRead);
  const markAllRead = useNotifications((s) => s.markAllRead);
  const text = useNoticeText();
  const ago = useRelativeTime();
  const [tab, setTab] = useState<'all' | 'bookings' | 'refunds' | 'offers'>('all');
  if (!user) return null;
  const match: Record<typeof tab, NoticeKind[]> = { all: ['booking', 'refund', 'offer', 'reminder'], bookings: ['booking', 'reminder'], refunds: ['refund'], offers: ['offer'] };
  const mine = items.filter((n) => n.uid === user.uid && match[tab].includes(n.kind));
  const anyUnread = items.some((n) => n.uid === user.uid && !n.read);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold break-words sm:text-[28px]">{t('web.account.menu.notifications')}</h1>
        <div className="flex max-w-full min-w-0 flex-wrap items-center gap-3">
          <div className="no-scrollbar max-w-full overflow-x-auto">
            <Segmented
              label={t('web.account.menu.notifications')}
              value={tab}
              onChange={setTab}
              options={(['all', 'bookings', 'refunds', 'offers'] as const).map((x) => ({ value: x, label: t(`web.notifications.tabs.${x}`) }))}
            />
          </div>
          {anyUnread && (
            <button type="button" onClick={() => markAllRead(user.uid)} className="font-bold text-primary hover:underline">
              {t('web.notifications.markAll')}
            </button>
          )}
        </div>
      </div>
      <Card className="overflow-hidden">
        {mine.length === 0 ? (
          <p className="p-10 text-center text-muted">{t('web.notifications.empty')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {mine.map((n) => {
              const { title, body } = text(n);
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => {
                      markRead(n.id);
                      if (n.href) router.push(n.href);
                    }}
                    className={`flex w-full items-start gap-4 px-5 py-4 text-left hover:bg-bg3 ${n.read ? '' : 'bg-primary50/70'}`}
                  >
                    <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${n.read ? 'bg-bg2' : 'bg-white'} text-primary`}>
                      <Icon name={NOTICE_ICONS[n.key] ?? 'bell'} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold">{title}</span>
                      <span className="block text-[13px] text-muted">{body}</span>
                    </span>
                    <span className="shrink-0 text-[12px] text-muted">{ago(n.at)}</span>
                    <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${n.read ? '' : 'bg-primary'}`} aria-label={n.read ? undefined : t('web.notifications.unread')} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

const FAQ_KEYS = ['refund', 'change', 'show', 'late', 'invoice', 'hold', 'limit'] as const;
const TOPICS: TicketTopic[] = ['refund', 'booking', 'payment', 'venue', 'other'];

/** Web page 28 — Help centre (app screen 37). */
export function HelpPage() {
  const { t } = useT();
  const { user } = useAccess('main');
  const tickets = useSupport((s) => s.tickets);
  const [query, setQuery] = useState('');
  const [raising, setRaising] = useState(false);
  const [open, setOpen] = useState<string | null>('refund');
  if (!user) return null;
  const q = query.trim().toLowerCase();
  const faqs = FAQ_KEYS.filter((k) => !q || `${t(`web.help.faq.${k}.q`)} ${t(`web.help.faq.${k}.a`)}`.toLowerCase().includes(q));
  const mine = tickets.filter((x) => x.uid === user.uid);
  const contacts: { icon: IconName; title: string; sub: string; onClick?: () => void }[] = [
    { icon: 'phone', title: t('web.help.call'), sub: t('web.help.callSub') },
    { icon: 'chat', title: t('web.help.whatsapp'), sub: t('web.help.whatsappSub') },
    { icon: 'file', title: t('web.help.ticket'), sub: t('web.help.ticketSub'), onClick: () => setRaising(true) },
  ];
  return (
    <>
      <h1 className="text-2xl font-extrabold break-words sm:text-[28px]">{t('web.help.title')}</h1>
      <div className="flex h-[52px] items-center gap-2.5 rounded-xl border border-line2 bg-white px-4 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary50">
        <Icon name="search" className="text-muted" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('web.help.search')} aria-label={t('web.help.search')} className="h-full flex-1 bg-transparent outline-none" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {contacts.map((c) => {
          const inner = (
            <>
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-bg2 text-primary">
                <Icon name={c.icon} />
              </span>
              <span className="min-w-0 text-left">
                <span className="block font-bold">{c.title}</span>
                <span className="block text-[13px] text-muted">{c.sub}</span>
                {!c.onClick && <span className="mt-1 inline-block text-[11px] font-semibold text-muted2">{t('web.help.numberSoon')}</span>}
              </span>
            </>
          );
          // TODO(owner): support phone and WhatsApp numbers; until then only "Raise a ticket" works.
          return c.onClick ? (
            <button key={c.title} type="button" onClick={c.onClick} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 hover:border-primary">
              {inner}
            </button>
          ) : (
            <div key={c.title} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4">
              {inner}
            </div>
          );
        })}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="overflow-hidden">
          <h2 className="bg-bg3 px-5 py-3.5 font-bold">{t('web.help.faqTitle')}</h2>
          {faqs.length === 0 && <p className="border-t border-line px-5 py-6 text-muted">{t('web.help.noMatch')}</p>}
          {faqs.map((k) => {
            const expanded = open === k || !!q;
            return (
              <div key={k} className="border-t border-line">
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(open === k ? null : k)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-semibold hover:bg-bg3">
                  {t(`web.help.faq.${k}.q`)}
                  <Icon name={expanded ? 'minus' : 'plus'} size={18} />
                </button>
                {expanded && <p className="-mt-1 px-5 pb-4 text-[14px] leading-relaxed text-muted">{t(`web.help.faq.${k}.a`)}</p>}
              </div>
            );
          })}
        </Card>
        <Card className="p-5">
          <h2 className="font-bold">{t('web.help.recent')}</h2>
          {mine.length === 0 ? (
            <p className="mt-2 text-[14px] text-muted">{t('web.help.noTickets')}</p>
          ) : (
            <ul className="mt-1 divide-y divide-line">
              {mine.slice(0, 5).map((x) => (
                <li key={x.id} className="py-3">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{t(`web.help.topics.${x.topic}`)}</p>
                      <p className="text-[12px] text-muted">
                        {x.id}
                        {x.bookingId && ` · ${x.bookingId}`}
                      </p>
                    </div>
                    <Pill tone={x.status === 'open' ? 'warning' : x.status === 'closed' ? 'neutral' : 'success'}>{t(`web.help.status.${x.status}`)}</Pill>
                  </div>
                  {x.reply && (
                    <p className="mt-2 rounded-lg bg-bg3 p-2.5 text-[13px] text-ink2">
                      <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{t('web.help.teamReply')}</span>
                      {x.reply}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Button variant="soft" size="sm" className="mt-3 w-full" onClick={() => setRaising(true)}>
            {t('web.help.ticket')}
          </Button>
        </Card>
      </div>
      {raising && <TicketDialog uid={user.uid} onClose={() => setRaising(false)} />}
    </>
  );
}

function TicketDialog({ uid, onClose }: { uid: string; onClose: () => void }) {
  const { t } = useT();
  const bookings = useBookings((s) => s.bookings);
  const [busy, setBusy] = useState(false);
  const mine = myBookings(bookings, uid);
  const [topic, setTopic] = useState<TicketTopic>('refund');
  const [bookingId, setBookingId] = useState(mine[0]?.id ?? '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  if (sent) {
    return (
      <Modal title={t('web.help.sentTitle')} onClose={onClose}>
        <p className="text-muted">{t('web.help.sentBody', { id: sent })}</p>
        <Button className="mt-5 w-full" onClick={onClose}>
          {t('web.book.ok')}
        </Button>
      </Modal>
    );
  }
  return (
    <Modal title={t('web.help.ticket')} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <Field label={t('web.help.topic')}>
          {(id) => (
            <select id={id} value={topic} onChange={(e) => setTopic(e.target.value as TicketTopic)} className={inputClass(false)}>
              {TOPICS.map((x) => (
                <option key={x} value={x}>
                  {t(`web.help.topics.${x}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('web.help.booking')}>
          {(id) => (
            <select id={id} value={bookingId} onChange={(e) => setBookingId(e.target.value)} className={inputClass(false)}>
              <option value="">{t('web.help.noBooking')}</option>
              {mine.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id} · {t(`sports.${b.sport}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('web.help.message')}>
          {(id) => (
            <textarea
              id={id}
              rows={4}
              value={message}
              onChange={(e) => (setMessage(e.target.value.slice(0, 1000)), setError(false))}
              className={`w-full rounded-xl border bg-white p-3 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary50 ${error ? 'border-error' : 'border-line2'}`}
            />
          )}
        </Field>
        <FieldError>{error ? t('web.help.messageError') : undefined}</FieldError>
      </div>
      <div className="mt-5 flex gap-3">
        <Button variant="outline" className="flex-1" onClick={onClose}>
          {t('web.common.cancel')}
        </Button>
        <Button
          className="flex-1"
          disabled={busy}
          onClick={async () => {
            if (message.trim().length < 10) return setError(true);
            setBusy(true);
            setSent(await raiseTicket(topic, bookingId || null, message.trim()));
          }}
        >
          {t('web.help.send')}
        </Button>
      </div>
    </Modal>
  );
}

/** Account → Favourites (app: account/favourites): venues the player hearted, with a quick way to book. */
export function FavouritesPage() {
  const { t, lang } = useT();
  const { user } = useAccess('main');
  const favourites = useDiscover((s) => s.favourites);
  const toggle = useDiscover((s) => s.toggleFavourite);
  if (!user) return null;
  const venues = favourites.map((id) => getVenue(id)).filter((v) => v !== undefined);
  return (
    <>
      <h1 className="text-2xl font-extrabold break-words sm:text-[28px]">{t('web.account.menu.favourites')}</h1>
      {venues.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="font-bold">{t('web.favourites.emptyTitle')}</p>
          <p className="mt-1 text-[14px] text-muted">{t('web.favourites.emptyBody')}</p>
          <ButtonLink href="/search" className="mt-4">
            {t('web.favourites.explore')}
          </ButtonLink>
        </Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {venues.map((v) => {
            const name = lang === 'ta' ? v.nameTa : v.nameEn;
            return (
              <li key={v.id}>
                <Card className="flex items-center gap-3 p-3">
                  <Link href={`/venue/${v.id}`} className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-bg2">
                    <Photo src={v.cover} alt="" fill sizes="96px" className="object-cover" />
                  </Link>
                  <Link href={`/venue/${v.id}`} className="min-w-0 flex-1 hover:underline">
                    <span className="block truncate font-bold">{name}</span>
                    <span className="block truncate text-[13px] text-muted">{v.sports.map((s) => t(`sports.${s.code}`)).join(' · ')}</span>
                  </Link>
                  <button type="button" onClick={() => toggle(v.id)} aria-label={t('web.venue.unsave', { name })} className="rounded-full p-2 text-error hover:bg-error-bg">
                    <Icon name="heart" size={20} className="fill-current" />
                  </button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
