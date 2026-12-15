'use client';

import { useEffect, useEffectEvent, useId, useState, type ReactNode } from 'react';
import { create } from 'zustand';

import { useT } from '@/i18n';
import { refreshLive } from '@/lib/live';

import { Icon } from '../Icon';
import { inputClass } from '../Overlay';
import { Button, Card } from '../ui';

/** Bumped after every admin write, so every list on screen reloads (the app uses React Query invalidation). */
const useAdminVersion = create<{ v: number }>()(() => ({ v: 0 }));

/** After a write: reload admin lists, and the customer-side catalogue so this browser's player pages agree. */
export async function adminChanged() {
  useAdminVersion.setState((s) => ({ v: s.v + 1 }));
  await refreshLive(true);
}

export type Loaded<T> = { data: T | undefined; error: string | null; loading: boolean; reload: () => void };

/** Reads from the backend; reloads when `deps` change or after any admin write. */
export function useAdminData<T>(read: () => Promise<T>, deps: unknown[] = []): Loaded<T> {
  const v = useAdminVersion((s) => s.v);
  const [state, setState] = useState<{ data: T | undefined; error: string | null; loading: boolean }>({ data: undefined, error: null, loading: true });
  const [nonce, setNonce] = useState(0);
  const load = useEffectEvent(read);
  const key = JSON.stringify(deps);
  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((s) => ({ ...s, loading: true, error: null }));
    load().then(
      (data) => alive && setState({ data, error: null, loading: false }),
      (e: unknown) => alive && setState((s) => ({ ...s, error: e instanceof Error ? e.message : String(e), loading: false })),
    );
    return () => {
      alive = false;
    };
  }, [key, v, nonce]);
  return { ...state, reload: () => setNonce((n) => n + 1) };
}

/** Runs a write and reports a failure in words instead of a silent no-op. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      const r = await fn();
      await adminChanged();
      return r;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

export function AdminTitle({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-[26px] font-extrabold leading-tight">{title}</h1>
        {sub && <p className="mt-0.5 text-[14px] text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function LoadState({ loaded, children }: { loaded: Loaded<unknown>; children: () => ReactNode }) {
  const { t } = useT();
  if (loaded.data !== undefined) return <>{children()}</>;
  if (loaded.error)
    return (
      <Card className="p-6 text-center">
        <p className="font-bold">{t('admin.loadFailed')}</p>
        <p className="mt-1 text-[13px] text-muted">{loaded.error}</p>
        <Button size="sm" variant="soft" className="mt-3" onClick={loaded.reload}>
          {t('admin.retry')}
        </Button>
      </Card>
    );
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <div className="h-24 animate-pulse rounded-2xl bg-bg2" />
      <div className="h-24 animate-pulse rounded-2xl bg-bg2" />
    </div>
  );
}

export function ErrorNote({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="mt-3 rounded-xl bg-error-bg p-3 text-[14px] font-semibold text-error">
      {text}
    </p>
  );
}

/** Side panel for longer forms (Add venue, Create coupon, Add tournament — web pages 31, 36, 38). Full screen on phones. */
export function Drawer({ title, sub, onClose, children, footer }: { title: string; sub?: string; onClose: () => void; children: ReactNode; footer: ReactNode }) {
  const { t } = useT();
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()} className="flex h-full w-full flex-col bg-white sm:max-w-[520px]">
        <div className="flex items-start gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-xl font-extrabold">
              {title}
            </h2>
            {sub && <p className="text-[13px] text-muted">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={t('web.common.close')} className="rounded-lg p-1 text-muted hover:bg-bg2 hover:text-ink">
            <Icon name="x" size={22} />
          </button>
        </div>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">{children}</div>
        <div className="flex flex-wrap gap-3 border-t border-line px-6 py-4">{footer}</div>
      </div>
    </div>
  );
}

export function Labeled({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink2">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

/** Mon … Sun toggles (1 = Monday). */
export function DayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap gap-1.5">
      {[1, 2, 3, 4, 5, 6, 7].map((d) => {
        const on = value.includes(d);
        return (
          <button
            key={d}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== d) : [...value, d].sort())}
            className={`h-9 min-w-11 rounded-full border px-2.5 text-[13px] font-bold ${on ? 'border-ink bg-ink text-white' : 'border-line2 bg-white text-ink2 hover:bg-bg2'}`}
          >
            {t(`admin.day_${d}`)}
          </button>
        );
      })}
    </div>
  );
}

/** Whole hours as a <select>, "9 AM" … */
export function HourSelect({ id, value, onChange, from = 0, to = 24 }: { id: string; value: number; onChange: (h: number) => void; from?: number; to?: number }) {
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const label = (h: number) => (h === 0 || h === 24 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`);
  return (
    <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} className={inputClass(false)}>
      {hours.map((h) => (
        <option key={h} value={h}>
          {label(h)}
        </option>
      ))}
    </select>
  );
}

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const plusDays = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/** "All locations" / one area (web pages 29, 30, 37). */
export function AreaSelect({ areas, value, onChange }: { areas: { id: string; name_en: string; name_ta: string }[]; value: string | null; onChange: (id: string | null) => void }) {
  const { t, lang } = useT();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">{t('admin.location')}</span>
      <Icon name="pin" size={16} className="pointer-events-none absolute left-3 text-muted" />
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        className="h-10 appearance-none rounded-full border border-line2 bg-white pl-9 pr-9 text-[13px] font-semibold"
      >
        <option value="">{t('admin.allLocations')}</option>
        {areas.map((a) => (
          <option key={a.id} value={a.id}>
            {lang === 'ta' ? a.name_ta || a.name_en : a.name_en}
          </option>
        ))}
      </select>
      <Icon name="down" size={16} className="pointer-events-none absolute right-3 text-muted" />
    </label>
  );
}

/** Card with a heading row. */
export function Panel({ title, sub, actions, children, className = '' }: { title?: string; sub?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={`p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            {title && <h2 className="text-lg font-extrabold">{title}</h2>}
            {sub && <p className="text-[13px] text-muted">{sub}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </Card>
  );
}

/** Search box used on the admin lists (venues, bookings, events, pricing), as in the app. */
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { t } = useT();
  return (
    <div className="relative">
      <Icon name="search" size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass(false)} pr-10 pl-10`} />
      {value && (
        <button type="button" aria-label={t('web.common.close')} onClick={() => onChange('')} className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-bg3">
          <Icon name="x" size={15} />
        </button>
      )}
    </div>
  );
}
