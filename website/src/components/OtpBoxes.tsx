'use client';

import { useRef } from 'react';

export const OTP_LENGTH = 6;

/** Six one-digit boxes. Typing moves forward, Backspace moves back, pasting fills all boxes. */
export function OtpBoxes({
  value,
  onChange,
  label,
  digitLabel,
  invalid,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  digitLabel: (n: number) => string;
  invalid?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (i: number) => refs.current[Math.max(0, Math.min(OTP_LENGTH - 1, i))]?.focus();

  const setAt = (i: number, digits: string) => {
    const next = (value.slice(0, i) + digits + value.slice(i + digits.length)).replace(/\D/g, '').slice(0, OTP_LENGTH);
    onChange(next);
    focus(i + digits.length);
  };

  return (
    <div role="group" aria-label={label} className="flex w-full max-w-[22rem] gap-1.5 sm:gap-2">
      {Array.from({ length: OTP_LENGTH }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={OTP_LENGTH}
          aria-label={digitLabel(i + 1)}
          aria-invalid={invalid || undefined}
          autoFocus={i === 0}
          value={value[i] ?? ''}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '');
            if (digits) setAt(i, digits);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              if (value[i]) onChange(value.slice(0, i) + value.slice(i + 1));
              else if (i > 0) {
                onChange(value.slice(0, i - 1) + value.slice(i));
                focus(i - 1);
              }
            } else if (e.key === 'ArrowLeft') focus(i - 1);
            else if (e.key === 'ArrowRight') focus(i + 1);
          }}
          className={`h-14 w-0 min-w-0 flex-1 rounded-xl border text-center text-2xl font-bold outline-none focus:border-primary focus:ring-4 focus:ring-primary50 ${
            invalid ? 'border-error' : 'border-line2'
          }`}
        />
      ))}
    </div>
  );
}
