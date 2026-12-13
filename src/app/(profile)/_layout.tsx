import { Stack } from 'expo-router';

import { colors } from '@/theme/tokens';

/** Screens 6–11 (profile, sports, location, ward, notifications) — after sign-in, before Home. */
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
