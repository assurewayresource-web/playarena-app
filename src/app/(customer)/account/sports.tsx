import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { TopBar } from '@/components/TopBar';
import { SportPicker } from '@/features/profile/SportPicker';
import type { SportCode } from '@/features/profile/types';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter } from '@/theme/tokens';

/** Account → Sports preferences. */
export default function EditSports() {
  const { t } = useTranslation();
  const uid = useSession((s) => s.user?.uid);
  const profile = useProfileStore((s) => (uid ? s.profiles[uid] : undefined));
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const [selected, setSelected] = useState<SportCode[]>(profile?.sports ?? []);
  if (!uid || !profile) return <Redirect href="/welcome" />;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('account.sports')} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AppText variant="bodyLg" color={colors.muted}>
          {t('profile.sportsSubtitle')}
        </AppText>
        <SportPicker selected={selected} onChange={setSelected} />
      </ScrollView>
      <View style={styles.footer}>
        <Button
          label={t('account.save')}
          disabled={selected.length === 0}
          onPress={() => {
            updateProfile(uid, { sports: selected });
            router.back();
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: gutter, gap: 18 },
  footer: { paddingHorizontal: gutter, paddingVertical: 12 },
});
