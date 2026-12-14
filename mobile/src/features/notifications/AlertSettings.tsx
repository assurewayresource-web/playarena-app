import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Switch } from 'react-native';
import { useTranslation } from 'react-i18next';

import { ListCard, ListRow } from '@/components/ListRow';
import { useSettings } from '@/stores/settings';
import { colors } from '@/theme/tokens';

const ALERTS = [
  { key: 'reminders', icon: 'clock' },
  { key: 'refunds', icon: 'rotate-cw' },
  { key: 'offers', icon: 'percent' },
] as const;

// Loaded lazily, never in Expo Go: its native module isn't there (same as the onboarding permission screen).
const Notifications =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    ? null
    : // eslint-disable-next-line @typescript-eslint/no-require-imports -- intentional lazy native import
      (require('expo-notifications') as typeof import('expo-notifications'));

/** The notification on/off switches, shown at the top of the Notifications screen. */
export function AlertSettings() {
  const { t } = useTranslation();
  const alerts = useSettings((s) => s.alerts);
  const setAlert = useSettings((s) => s.setAlert);
  const [allowed, setAllowed] = useState(true);
  // Re-checked on return from the system settings.
  useFocusEffect(
    useCallback(() => {
      void Notifications?.getPermissionsAsync().then((p) => setAllowed(p.granted));
    }, []),
  );

  // Asks inside the app; system settings only once Android no longer allows asking.
  const enable = async () => {
    if (!Notifications) return;
    await Notifications.setNotificationChannelAsync('default', { name: 'PlayArena', importance: Notifications.AndroidImportance.DEFAULT });
    const before = await Notifications.getPermissionsAsync();
    if (!before.canAskAgain) return Linking.openSettings();
    setAllowed((await Notifications.requestPermissionsAsync()).granted);
  };

  return (
    <ListCard>
      {!allowed ? <ListRow icon="bell-off" label={t('settings.blocked')} hint={t('settings.blockedHint')} onPress={() => void enable()} /> : null}
      {ALERTS.map((a) => (
        <ListRow
          key={a.key}
          icon={a.icon}
          label={t(`settings.alert_${a.key}`)}
          right={
            <Switch
              value={alerts[a.key]}
              onValueChange={(on) => setAlert(a.key, on)}
              accessibilityLabel={t(`settings.alert_${a.key}`)}
              trackColor={{ false: colors.line2, true: colors.primary }}
              thumbColor={colors.white}
            />
          }
        />
      ))}
    </ListCard>
  );
}
