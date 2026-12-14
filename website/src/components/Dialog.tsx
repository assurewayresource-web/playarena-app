'use client';

import { useEffect, useId, type ReactNode } from 'react';

import { Button } from './ui';

/** Small alert box (the app's Alert.alert): a title, a message and one button. Escape or a click outside closes it. */
export function Dialog({
  title,
  children,
  action,
  onClose,
}: {
  title: string;
  children: ReactNode;
  action: string;
  onClose: () => void;
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-6"
      >
        <h2 id={titleId} className="text-lg font-bold">
          {title}
        </h2>
        <div className="mt-2 text-[15px] text-muted">{children}</div>
        <Button autoFocus onClick={onClose} className="mt-5 w-full">
          {action}
        </Button>
      </div>
    </div>
  );
}
