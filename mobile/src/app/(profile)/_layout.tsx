import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** Create profile (2 steps), location and notifications — after sign-in, before Home. */
export default function ProfileLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: 'slide_from_right',
      }}
    />
  );
}
