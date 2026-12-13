import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ProfileStepLayout } from '@/features/profile/ProfileStepLayout';
import { SportPicker } from '@/features/profile/SportPicker';
import type { SportCode } from '@/features/profile/types';
import type { Language } from '@/i18n';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { colors } from '@/theme/tokens';

/** Screen 8 — Create profile, step 2 of 2. Sports are shown with both English and Tamil names (§8.2 #8). */
export default function SportsYouPlay() {
  const { t, i18n: active } = useTranslation();
  const user = useSession((s) => s.user);
  const draft = useProfileStore((s) => (s.draft && user && s.draft.uid === user.uid ? s.draft : null));
  const completeProfile = useProfileStore((s) => s.completeProfile);
  const language = useSettings((s) => s.language);
  // Selection order is kept: Home shows the sports in the order they were picked.
  const [selected, setSelected] = useState<SportCode[]>(draft?.sports ?? []);

  if (!user) return <Redirect href="/welcome" />;
  if (!draft?.fullName || !draft.dob) return <Redirect href="/profile-1" />;

  const onFinish = () => {
    if (selected.length === 0 || !draft.fullName || !draft.dob) return;
    // TODO(backend): upsert into Supabase `profiles` (§7) instead of the local store.
    completeProfile(user.uid, {
      fullName: draft.fullName,
      email: draft.email ?? null,
      dob: draft.dob,
      gender: draft.gender ?? null,
      sports: selected,
      language: language ?? (active.language as Language),
    });
    router.push('/location');
  };

  return (
    <ProfileStepLayout
      step={2}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile-1'))}
      footer={<Button label={t('profile.finish')} onPress={onFinish} disabled={selected.length === 0} />}
    >
      <AppText variant="sheetTitle" accessibilityRole="header">
        {t('profile.sportsTitle')}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
        {t('profile.sportsSubtitle')}
      </AppText>

      <View style={styles.list}>
        <SportPicker selected={selected} onChange={setSelected} />
      </View>
    </ProfileStepLayout>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: 6 },
  list: { marginTop: 22 },
});
