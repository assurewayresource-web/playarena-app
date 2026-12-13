import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { SPORT_ICONS } from '@/components/SportChip';
import { ProfileStepLayout } from '@/features/profile/ProfileStepLayout';
import { SPORT_CODES, type SportCode } from '@/features/profile/types';
import i18n, { type Language } from '@/i18n';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { useSettings } from '@/stores/settings';
import { colors, radius } from '@/theme/tokens';

const tEn = i18n.getFixedT('en');
const tTa = i18n.getFixedT('ta');

/** Screen 8 — Create profile, step 3 of 3. Sports are shown with both English and Tamil names (§8.2 #8). */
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

  const toggle = (code: SportCode) =>
    setSelected((cur) => (cur.includes(code) ? cur.filter((c) => c !== code) : [...cur, code]));

  const onFinish = () => {
    if (selected.length === 0 || !draft.fullName || !draft.dob) return;
    // TODO(backend): upsert into Supabase `profiles` (§7) instead of the local store.
    completeProfile(user.uid, {
      fullName: draft.fullName,
      email: draft.email ?? null,
      dob: draft.dob,
      gender: draft.gender ?? null,
      skillLevel: draft.skillLevel ?? null,
      playTimes: draft.playTimes ?? [],
      sports: selected,
      language: language ?? (active.language as Language),
    });
    router.push('/location');
  };

  const tamilFirst = active.language === 'ta';

  return (
    <ProfileStepLayout
      step={3}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile-2'))}
      footer={<Button label={t('profile.finish')} onPress={onFinish} disabled={selected.length === 0} />}
    >
      <AppText variant="sheetTitle" accessibilityRole="header">
        {t('profile.sportsTitle')}
      </AppText>
      <AppText variant="bodyLg" color={colors.muted} style={styles.subtitle}>
        {t('profile.sportsSubtitle')}
      </AppText>

      <View style={styles.list}>
        {SPORT_CODES.map((code) => {
          const isSelected = selected.includes(code);
          const en = tEn(`sports.${code}`);
          const ta = tTa(`sports.${code}`);
          return (
            <Pressable
              key={code}
              onPress={() => toggle(code)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={`${en}, ${ta}`}
              style={[styles.card, isSelected && styles.cardSelected]}
            >
              <View style={[styles.iconTile, isSelected && styles.iconTileSelected]}>
                <MaterialCommunityIcons
                  name={SPORT_ICONS[code]}
                  size={28}
                  color={isSelected ? colors.white : colors.primary}
                />
              </View>
              <View style={styles.names}>
                <AppText variant="heading" weight="semibold">
                  {tamilFirst ? ta : en}
                </AppText>
                <AppText variant="body" color={colors.muted}>
                  {tamilFirst ? en : ta}
                </AppText>
              </View>
              <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                {isSelected ? <Feather name="check" size={18} color={colors.white} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </ProfileStepLayout>
  );
}

const styles = StyleSheet.create({
  subtitle: { marginTop: 6 },
  list: { marginTop: 22, gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 80,
    padding: 12,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  cardSelected: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  iconTile: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconTileSelected: { backgroundColor: colors.ink },
  names: { flex: 1, gap: 2 },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  checkboxSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
});
