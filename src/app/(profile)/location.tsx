import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { auth } from '@/lib/auth';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

/**
 * PLACEHOLDER for screen 9 (Select your location). Lands here after "Finish" on screen 8
 * so the onboarding flow can be exercised end to end. Replace in the next build step.
 */
export default function LocationPlaceholder() {
  const { t } = useTranslation();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));

  return (
    <Screen contentStyle={styles.center}>
      <View style={styles.body}>
        <AppText variant="title" align="center" accessibilityRole="header">
          {t('next.title')}
        </AppText>
        <AppText variant="bodyLg" color={colors.muted} align="center">
          {profile ? `${profile.fullName} · ${profile.sports.map((s) => t(`sports.${s}`)).join(', ')}` : ''}
        </AppText>
        <AppText variant="body" color={colors.muted2} align="center">
          {t('next.body')}
        </AppText>
      </View>
      <Button
        label={t('common.signOut')}
        variant="outline"
        onPress={async () => {
          await auth.signOut();
          router.replace('/welcome');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', gap: 32 },
  body: { gap: 8 },
});
