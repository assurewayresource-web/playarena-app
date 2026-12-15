import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { useT } from '@/i18n';

import { Icon } from './Icon';

type Variant = 'primary' | 'outline' | 'soft' | 'dark' | 'danger';
type Size = 'md' | 'sm' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-primary text-white hover:bg-primary900 disabled:bg-primary/40',
  outline: 'border border-line2 bg-white text-ink hover:bg-bg3 disabled:text-muted2',
  soft: 'bg-primary50 text-primary hover:bg-primary200/60',
  dark: 'bg-ink text-white hover:bg-ink2',
  danger: 'bg-error text-white hover:bg-error/90',
};
const SIZES: Record<Size, string> = {
  sm: 'h-9 rounded-[10px] px-3.5 text-sm',
  md: 'h-12 rounded-xl px-5 text-[15px]',
  lg: 'h-14 rounded-xl px-7 text-base',
};

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', extra = '') {
  return `inline-flex items-center justify-center gap-2 whitespace-nowrap font-bold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${extra}`;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: Size }) {
  return <button type="button" className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

/** Rounded filter chip. `selected` = dark (filters), `tone="soft"` = blue (slot chips). */
export function Chip({
  selected = false,
  tone = 'plain',
  className = '',
  ...props
}: ComponentProps<'button'> & { selected?: boolean; tone?: 'plain' | 'soft' }) {
  const look = selected
    ? 'border-ink bg-ink text-white'
    : tone === 'soft'
      ? 'border-primary200 bg-primary50 text-primary hover:bg-primary200/50'
      : 'border-line2 bg-white text-ink hover:bg-bg3';
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[13px] font-semibold ${look} ${className}`}
      {...props}
    />
  );
}

type Tone = 'success' | 'warning' | 'error' | 'neutral' | 'primary';
const PILL: Record<Tone, string> = {
  success: 'bg-success-bg text-success',
  warning: 'bg-warning-bg text-warning',
  error: 'bg-error-bg text-error',
  neutral: 'bg-bg2 text-ink2',
  primary: 'bg-primary50 text-primary',
};

export function Pill({ tone = 'neutral', children, className = '' }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${PILL[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Card({ className = '', ...props }: ComponentProps<'div'>) {
  return <div className={`rounded-2xl border border-line bg-white ${className}`} {...props} />;
}

/** A venue nobody has rated yet shows "New" instead of a misleading 0.0 (0). */
export function Rating({ rating, count }: { rating: number; count: number }) {
  const { t } = useT();
  if (count === 0) return <span className="inline-flex items-center rounded-full bg-primary50 px-2 py-0.5 text-[12px] font-bold text-primary">{t('web.venue.newVenue')}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-[13px] font-semibold">
      <Icon name="star" size={15} className="text-accent" />
      {rating.toFixed(1)} <span className="font-medium text-muted">({count})</span>
    </span>
  );
}

/** Two-to-four option switch (Court 1 / Court 2, Indoor / Outdoor …). */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-xl bg-bg2 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`shrink-0 rounded-[9px] px-3 py-2 text-[13px] font-semibold sm:px-4 ${o.value === value ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-line2'}`}
    >
      <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-[13px] font-medium text-error">
      {children}
    </p>
  );
}
