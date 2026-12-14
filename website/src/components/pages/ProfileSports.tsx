'use client';

import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { translate, useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { SPORT_CODES, SPORT_IMAGES, type SportCode } from '@/lib/profile';
import { routeForUser, useProfileStore } from '@/stores/profile';

import { Icon } from '../Icon';
import { ProfileStep } from '../ProfileStep';
import { Button, FieldError } from '../ui';

export function ProfileSports() {
  const { t, lang } = useT();
  const router = useRouter();
  const editing = useSearchParams().get('edit') === '1';
  const { user, profile, ready } = useAccess('profile');
  const draft = useProfileStore((s) => (user && s.draft?.uid === user.uid ? s.draft : null));
  const completeProfile = useProfileStore((s) => s.completeProfile);
  const [sports, setSports] = useState<SportCode[]>(draft?.sports ?? profile?.sports ?? []);
  const [error, setError] = useState(false);
  // Finishing clears the draft; without this the guard below would send the user back to step 1.
  const [finished, setFinished] = useState(false);

  // Step 1 not filled in (e.g. opened this URL directly): go back to it.
  const missingStep1 = ready && !finished && !draft?.fullName;
  useEffect(() => {
    if (missingStep1) router.replace('/profile');
  }, [missingStep1, router]);

  if (!ready || !user || !draft?.fullName) return null;

  const toggle = (code: SportCode) => {
    setError(false);
    setSports((s) => (s.includes(code) ? s.filter((c) => c !== code) : [...s, code]));
  };

  const finish = () => {
    if (!sports.length) return setError(true);
    setFinished(true);
    completeProfile(user.uid, {
      fullName: draft.fullName ?? '',
      email: draft.email ?? null,
      dob: draft.dob ?? '',
      gender: draft.gender ?? null,
      sports,
      language: lang,
    });
    router.replace(editing ? '/account' : routeForUser(user.uid));
  };

  return (
    <ProfileStep step={2} title={t('profile.sportsTitle')} subtitle={t('web.profile.sportsPick')} wide>
      <div role="group" aria-label={t('profile.sportsTitle')} className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {SPORT_CODES.map((code) => {
          const on = sports.includes(code);
          return (
            <button
              key={code}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(code)}
              className={`overflow-hidden rounded-2xl border bg-white text-left ${on ? 'border-primary ring-2 ring-primary' : 'border-line hover:border-line2'}`}
            >
              <Image src={SPORT_IMAGES[code]} alt="" width={400} height={260} sizes="(min-width: 768px) 190px, 45vw" className="h-32 w-full object-cover" />
              <span className="flex items-center justify-between gap-2 px-3.5 py-3">
                <span>
                  <span className="block font-bold">{t(`sports.${code}`)}</span>
                  {/* The other language's name too, as on the app's screen 8. */}
                  <span className="block text-xs text-muted" lang={lang === 'ta' ? 'en' : 'ta'}>
                    {translate(lang === 'ta' ? 'en' : 'ta', `sports.${code}`)}
                  </span>
                </span>
                <span className={`flex size-5 items-center justify-center rounded-md border-[1.5px] ${on ? 'border-primary bg-primary text-white' : 'border-line2'}`}>
                  {on && <Icon name="check" size={14} strokeWidth={3} />}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <FieldError>{error && t('profile.errors.sportsRequired')}</FieldError>
      <div className="mt-6 flex items-center justify-between">
        <button type="button" onClick={() => router.push('/profile')} className="flex items-center gap-1 font-semibold text-muted hover:text-ink">
          <Icon name="left" size={16} /> {t('web.profile.back')}
        </button>
        <Button onClick={finish} className="w-44 sm:w-52">
          {t('profile.finish')}
        </Button>
      </div>
    </ProfileStep>
  );
}
