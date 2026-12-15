import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useAdmin } from '@/stores/admin';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

/** Admin area (screens 38–44). The database refuses non-admins regardless; this keeps the screens away from them. */
export default function AdminLayout() {
  const user = useSession((s) => s.user);
  const isAdmin = useAdmin((s) => s.isAdmin);
  if (user && isAdmin === null) return <ActivityIndicator size="large" color={colors.primary} style={{ flex: 1 }} />;
  if (!user || !isAdmin) return <Redirect href="/home" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg3 } }} />;
}
