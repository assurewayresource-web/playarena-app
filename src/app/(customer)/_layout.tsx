import { Redirect, Stack } from 'expo-router';

import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

/** Signed-in customer area. Signing out anywhere inside drops back to Welcome. */
export default function CustomerLayout() {
  const user = useSession((s) => s.user);
  const hasProfile = useProfileStore((s) => !!(user && s.profiles[user.uid]));
  if (!user || !hasProfile) return <Redirect href="/welcome" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
