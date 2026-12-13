import Feather from '@expo/vector-icons/Feather';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ProfileStepLayout } from '@/features/profile/ProfileStepLayout';
import { PLAY_TIMES, SKILL_LEVELS, type Gender, type PlayTime, type SkillLevel } from '@/features/profile/types';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

/** Screen 7 — Create profile, step 2 of 3. Every field is optional (Overview §8.2 #7). */
export default function AboutYou() {
  const { t } = useTranslation();
  const user = useSession((s) => s.user);
  const draft = useProfileStore((s) => (s.draft && user && s.draft.uid === user.uid ? s.draft : null));
  const updateDraft = useProfileStore((s) => s.updateDraft);

  const [gender, setGender] = useState<Gender | null>(draft?.gender ?? null);
  const [skill, setSkill] = useState<SkillLevel | null>(draft?.skillLevel ?? null);
  const [playTimes, setPlayTimes] = useState<PlayTime[]>(draft?.playTimes ?? []);

  if (!user) return <Redirect href="/welcome" />;
  if (!draft?.fullName || !draft.dob) return <Redirect href="/profile-1" />;

  const togglePlayTime = (p: PlayTime) =>
    setPlayTimes((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  const onContinue = () => {
    updateDraft(user.uid, { gender, skillLevel: skill, playTimes });
    router.push('/sports');
  };

  return (
    <ProfileStepLayout
      step={2}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile-1'))}
      footer={
        <View style={styles.footer}>
          <Button label={t('common.continue')} onPress={onContinue} />
          <AppText variant="body" color={colors.muted} align="center">
            {t('profile.changeLater')}
          </AppText>
        </View>
      }
    >
      {/* Gender */}
      <AppText variant="sheetTitle" accessibilityRole="header">
        {t('profile.gender')}
      </AppText>
      <View style={styles.genderRow} accessibilityRole="radiogroup">
        {(['male', 'female'] as const).map((g) => {
          const selected = gender === g;
          return (
            <Pressable
              key={g}
              onPress={() => setGender(selected ? null : g)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              style={[styles.genderCard, selected && styles.cardSelected]}
            >
              <Feather name="user" size={30} color={selected ? colors.primary : colors.ink} />
              <AppText variant="bodyLg" weight="semibold" color={selected ? colors.primary : colors.ink}>
                {t(`profile.${g}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        onPress={() => setGender(gender === 'undisclosed' ? null : 'undisclosed')}
        accessibilityRole="radio"
        accessibilityState={{ checked: gender === 'undisclosed' }}
        style={styles.undisclosed}
        hitSlop={6}
      >
        <View style={[styles.radio, gender === 'undisclosed' && styles.radioSelected]}>
          {gender === 'undisclosed' ? <View style={styles.radioDot} /> : null}
        </View>
        <AppText variant="bodyLg" weight="medium">
          {t('profile.undisclosed')}
        </AppText>
      </Pressable>

      {/* Skill level — segmented control */}
      <AppText variant="sheetTitle" accessibilityRole="header" style={styles.section}>
        {t('profile.skill')}
      </AppText>
      <View style={styles.segmented} accessibilityRole="radiogroup">
        {SKILL_LEVELS.map((level) => {
          const selected = skill === level;
          return (
            <Pressable
              key={level}
              onPress={() => setSkill(selected ? null : level)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              style={[styles.segment, selected && styles.segmentSelected]}
            >
              {/* Wrap rather than shrink: Android's adjustsFontSizeToFit over-shrinks text that already fits. */}
              <AppText
                variant="bodyLg"
                weight={selected ? 'semibold' : 'medium'}
                color={selected ? colors.ink : colors.muted}
                align="center"
                numberOfLines={2}
              >
                {t(`profile.${level}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {/* Usually plays — multi-select chips */}
      <AppText variant="sheetTitle" accessibilityRole="header" style={styles.section}>
        {t('profile.playTimes')}
      </AppText>
      <View style={styles.chips}>
        {PLAY_TIMES.map((p) => {
          const selected = playTimes.includes(p);
          return (
            <Pressable
              key={p}
              onPress={() => togglePlayTime(p)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              {selected ? <Feather name="check" size={16} color={colors.primary} /> : null}
              <AppText variant="bodyLg" weight="medium" color={selected ? colors.primary : colors.ink2}>
                {t(`profile.${p}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </ProfileStepLayout>
  );
}

const styles = StyleSheet.create({
  footer: { gap: 12 },
  section: { marginTop: 32 },
  genderRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  genderCard: {
    flex: 1,
    minHeight: 104,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  cardSelected: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  undisclosed: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, alignSelf: 'flex-start' },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderWidth: 0, backgroundColor: colors.primary },
  radioDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.white },
  segmented: {
    flexDirection: 'row',
    marginTop: 14,
    padding: 4,
    borderRadius: radius.lg,
    backgroundColor: colors.bg2,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentSelected: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    elevation: 1,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primary50 },
});
