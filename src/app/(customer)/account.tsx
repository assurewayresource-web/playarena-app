import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { IconButton } from '@/components/IconButton';
import { Screen } from '@/components/Screen';
import { auth } from '@/lib/auth';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

/** PLACEHOLDER for screen 33 (Account): just the name and Sign out for now. */
export default function Account() {
  const { t } = useTranslation();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  return (
    <Screen>
      <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={() => router.back()} />
      <View style={styles.body}>
        <AppText variant="title" align="center" accessibilityRole="header">
          {profile?.fullName}
        </AppText>
        <AppText variant="bodyLg" color={colors.muted} align="center">
          {t('common.comingSoonBody')}
        </AppText>
      </View>
      <Button label={t('common.signOut')} variant="outline" onPress={() => void auth.signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { flex: 1, justifyContent: 'center', gap: 8 } });
