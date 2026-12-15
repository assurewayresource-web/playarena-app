'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { useT } from '@/i18n';
import { useAccess } from '@/lib/access';
import { formatDobDigits, isoToDobDigits, parseDob } from '@/lib/format';
import type { Gender } from '@/lib/profile';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';

import { Icon } from '../Icon';
import { ProfileStep } from '../ProfileStep';
import { Button, FieldError } from '../ui';

// Same rules as the app (mobile/src/app/(profile)/profile-1.tsx).
const NAME_CHARS = /^[^0-9!@#$%^&*()_+=[\]{};:"\\|<>/?~`]+$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type Errors = Partial<Record<'fullName' | 'email' | 'dob', string>>;

function validate(fullName: string, email: string, dobDigits: string): Errors {
  const errors: Errors = {};
  const name = fullName.trim();
  if (!name) errors.fullName = 'profile.errors.nameRequired';
  else if (name.length < 2 || name.length > 60 || !NAME_CHARS.test(name)) errors.fullName = 'profile.errors.nameInvalid';
  if (email.trim() && !EMAIL.test(email.trim())) errors.email = 'profile.errors.emailInvalid';
  const dob = parseDob(dobDigits);
  if ('error' in dob) errors.dob = `profile.errors.${dob.error}`;
  return errors;
}

const inputClass = (invalid: boolean) =>
  `h-[50px] w-full rounded-xl border bg-white px-3.5 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary50 ${invalid ? 'border-error' : 'border-line2'}`;

function GenderCard({ value, current, icon, label, onSelect }: { value: Gender; current: Gender | null; icon: 'male' | 'female'; label: string; onSelect: (g: Gender) => void }) {
  const selected = current === value;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => onSelect(value)}
      className={`flex flex-1 items-center gap-3 rounded-2xl border p-4 text-left ${selected ? 'border-primary bg-primary50 ring-1 ring-primary' : 'border-line hover:bg-bg3'}`}
    >
      <span className={`flex size-11 items-center justify-center rounded-xl ${selected ? 'bg-white text-primary' : 'bg-bg2 text-ink2'}`}>
        <Icon name={icon} />
      </span>
      <span className="flex-1 text-base font-bold">{label}</span>
      <span className={`size-5 rounded-full border-[1.5px] ${selected ? 'border-[6px] border-primary' : 'border-line2'}`} />
    </button>
  );
}

export function ProfileDetails() {
  const { t } = useT();
  const router = useRouter();
  const editing = useSearchParams().get('edit') === '1';
  const backToSignIn = useSession((s) => s.backToSignIn);
  const { user, profile, ready } = useAccess('profile');
  const draft = useProfileStore((s) => (user && s.draft?.uid === user.uid ? s.draft : null));
  const updateDraft = useProfileStore((s) => s.updateDraft);

  const seed = draft ?? profile;
  const [fullName, setFullName] = useState(seed?.fullName ?? user?.displayName ?? '');
  const [email, setEmail] = useState(seed?.email ?? user?.email ?? '');
  const [dobDigits, setDobDigits] = useState(isoToDobDigits(seed?.dob));
  const [gender, setGender] = useState<Gender | null>(seed?.gender ?? null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState(false);

  if (!ready || !user) return null;

  const onContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(fullName, email, dobDigits);
    setErrors(found);
    setSubmitted(true);
    if (Object.keys(found).length) return;
    const dob = parseDob(dobDigits);
    updateDraft(user.uid, {
      fullName: fullName.trim().replace(/\s+/g, ' '),
      email: email.trim() || null,
      dob: 'iso' in dob ? dob.iso : '',
      gender,
    });
    // ?edit=1: opened from Account → Edit profile; step 2 then returns to Account.
    router.push(editing ? '/profile/sports?edit=1' : '/profile/sports');
  };

  // After the first Continue, errors update as the user types.
  const revalidate = (name: string, mail: string, dob: string) => {
    if (submitted) setErrors(validate(name, mail, dob));
  };

  return (
    <ProfileStep step={1} title={t('web.profile.step1Title')}>
      <form noValidate onSubmit={onContinue} className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-[13px] font-semibold text-ink2">
              {t('profile.fullName')} *
            </label>
            <input
              id="fullName"
              autoComplete="name"
              autoFocus
              placeholder={t('profile.fullNamePlaceholder')}
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                revalidate(e.target.value, email, dobDigits);
              }}
              aria-invalid={Boolean(errors.fullName) || undefined}
              aria-describedby={errors.fullName ? 'fullName-error' : undefined}
              className={inputClass(Boolean(errors.fullName))}
            />
            <FieldError id="fullName-error">{errors.fullName && t(errors.fullName)}</FieldError>
          </div>
          <div>
            <label htmlFor="dob" className="mb-1.5 block text-[13px] font-semibold text-ink2">
              {t('profile.dob')} *
            </label>
            <input
              id="dob"
              inputMode="numeric"
              autoComplete="bday"
              placeholder={t('profile.dobPlaceholder')}
              value={formatDobDigits(dobDigits)}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
                setDobDigits(digits);
                revalidate(fullName, email, digits);
              }}
              aria-invalid={Boolean(errors.dob) || undefined}
              aria-describedby={errors.dob ? 'dob-error' : undefined}
              className={inputClass(Boolean(errors.dob))}
            />
            <FieldError id="dob-error">{errors.dob && t(errors.dob)}</FieldError>
          </div>
        </div>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-[13px] font-semibold text-ink2">
            {t('profile.email')}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={t('profile.emailPlaceholder')}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              revalidate(fullName, e.target.value, dobDigits);
            }}
            aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={errors.email ? 'email-error' : 'email-hint'}
            className={inputClass(Boolean(errors.email))}
          />
          {errors.email ? <FieldError id="email-error">{t(errors.email)}</FieldError> : <p id="email-hint" className="mt-1.5 text-xs text-muted">{t('profile.emailHint')}</p>}
        </div>
        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold text-ink2">{t('web.profile.genderOptional')}</legend>
          <div role="radiogroup" aria-label={t('profile.gender')} className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <GenderCard value="male" current={gender} icon="male" label={t('profile.male')} onSelect={setGender} />
              <GenderCard value="female" current={gender} icon="female" label={t('profile.female')} onSelect={setGender} />
            </div>
            <button type="button" role="radio" aria-checked={gender === 'undisclosed'} onClick={() => setGender('undisclosed')} className="flex items-center gap-2 self-start text-muted hover:text-ink">
              <span className={`size-5 rounded-full border-[1.5px] ${gender === 'undisclosed' ? 'border-[6px] border-primary' : 'border-line2'}`} />
              {t('profile.undisclosed')}
            </button>
          </div>
        </fieldset>
        <div className="mt-2 flex items-center justify-between gap-4">
          {/* Back: from Account → Edit profile it returns there; at sign-up it leaves this account and goes back to the number. */}
          <button
            type="button"
            onClick={() => {
              if (editing) return router.push('/account');
              backToSignIn();
              router.replace('/signin');
            }}
            className="flex items-center gap-1 font-semibold text-muted hover:text-ink"
          >
            <Icon name="left" size={16} /> {t('web.profile.back')}
          </button>
          <Button type="submit" className="w-44 sm:w-52">
            {t('web.profile.continue')}
          </Button>
        </div>
      </form>
    </ProfileStep>
  );
}
