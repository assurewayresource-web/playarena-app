import Feather from '@expo/vector-icons/Feather';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import type { NotificationChoice } from '@/features/profile/types';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

type NotificationsModule = typeof import('expo-notifications');

/**
 * expo-notifications is required lazily: it loads expo-application, whose native module isn't in Expo Go,
 * so a top-level import crashes the whole (profile) group there. Dev/release builds include it.
 */
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

/** Screen 11 — Notification permission (the last onboarding step). */
export default function NotificationPermission() {
  const { t } = useTranslation();
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const setNotifications = useProfileStore((s) => s.setNotifications);
  const [busy, setBusy] = useState(false);

  if (!user || !profile) return <Redirect href="/welcome" />;

  const finish = (choice: NotificationChoice) => {
    setNotifications(user.uid, choice);
    router.replace('/home');
  };

  const onAllow = async () => {
    setBusy(true);
    let choice: NotificationChoice = 'denied';
    try {
      if (inExpoGo) throw new Error('expo-notifications is not available in Expo Go');
      const { AndroidImportance, requestPermissionsAsync, setNotificationChannelAsync } =
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- intentional lazy native import (see above)
        require('expo-notifications') as NotificationsModule;
      // Android 8+ needs a channel before the Android 13+ permission prompt can appear.
      if (Platform.OS === 'android') {
        await setNotificationChannelAsync('default', { name: 'PlayArena', importance: AndroidImportance.DEFAULT });
      }
      const result = await requestPermissionsAsync();
      if (result.granted) {
        choice = 'allowed';
        // TODO(backend): getExpoPushTokenAsync({ projectId }) and upsert into push_tokens (§7)
        // once the EAS project and Supabase exist.
      }
    } catch {
      // Treat any failure like "no permission": never block the user from reaching Home.
    }
    finish(choice);
  };

  return (
    <Screen contentStyle={styles.screen}>
      <View style={styles.center}>
        <View style={styles.bell}>
          <Feather name="bell" size={30} color={colors.primary} />
        </View>
        <AppText variant="sheetTitle" align="center" accessibilityRole="header" style={styles.title}>
          {t('notifications.title')}
        </AppText>
        <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.body}>
          {t('notifications.body')}
        </AppText>
      </View>
      <Button label={t('notifications.allow')} onPress={() => void onAllow()} loading={busy} style={styles.allow} />
      <Button label={t('notifications.notNow')} variant="ghost" onPress={() => finish('skipped')} disabled={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: 8 },
  center: { flex: 1, justifyContent: 'center' },
  bell: {
    alignSelf: 'center',
    width: 80,
    height: 80,
    borderRadius: radius.hero,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: 18 },
  body: { marginTop: 8, paddingHorizontal: 8 },
  allow: { marginBottom: 6 },
});
