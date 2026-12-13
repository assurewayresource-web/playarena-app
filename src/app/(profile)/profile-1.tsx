import { Redirect, router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { ProfileFields, useProfileForm } from '@/features/profile/ProfileFields';
import { ProfileStepLayout } from '@/features/profile/ProfileStepLayout';
import { useLeaveSetup } from '@/features/profile/useLeaveSetup';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';

/** Screen 6 — Create profile, step 1 of 2: name, email, date of birth and gender (gender is optional). */
export default function ProfileDetails() {
  const { t } = useTranslation();
  const user = useSession((s) => s.user);
  const draft = useProfileStore((s) => (s.draft && user && s.draft.uid === user.uid ? s.draft : null));
  const updateDraft = useProfileStore((s) => s.updateDraft);
  const leave = useLeaveSetup();
  const form = useProfileForm({
    // Google sign-in already gives us a name and email; use them as a starting point.
    fullName: draft?.fullName ?? user?.displayName ?? '',
    email: draft?.email ?? user?.email ?? '',
    dob: draft?.dob,
    gender: draft?.gender ?? null,
  });

  if (!user) return <Redirect href="/welcome" />;

  const onContinue = form.submit((values) => {
    updateDraft(user.uid, values);
    router.push('/sports');
  });

  return (
    <ProfileStepLayout
      step={1}
      onBack={leave}
      footer={<Button label={t('common.continue')} onPress={() => void onContinue()} loading={form.formState.isSubmitting} />}
    >
      <ProfileFields form={form} />
    </ProfileStepLayout>
  );
}
