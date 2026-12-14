'use client';

import { useT } from '@/i18n';

import { ButtonLink } from '../ui';

export function NotFoundBlock({ body }: { body?: string }) {
  const { t } = useT();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-24 text-center">
      <h1 className="text-2xl font-extrabold">{t('web.notFound.title')}</h1>
      <p className="text-muted">{body ?? t('web.notFound.body')}</p>
      <ButtonLink href="/home" className="mt-2">
        {t('web.notFound.home')}
      </ButtonLink>
    </div>
  );
}
