import { router } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useTranslation } from 'react-i18next';

import { auth } from '@/lib/auth';

/**
 * Back on step 1 has nowhere to go (the auth stack was replaced after sign-in),
 * so it means "use a different number": confirm, sign out, return to Welcome.
 */
export function useLeaveSetup() {
  const { t } = useTranslation();
  return useCallback(() => {
    Alert.alert(t('profile.leaveTitle'), t('profile.leaveBody'), [
      { text: t('profile.cancel'), style: 'cancel' },
      {
        text: t('profile.leaveConfirm'),
        style: 'destructive',
        onPress: async () => {
          await auth.signOut();
          router.replace('/welcome');
        },
      },
    ]);
  }, [t]);
}
