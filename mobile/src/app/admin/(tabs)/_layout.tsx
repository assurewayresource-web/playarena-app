import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@/theme/tokens';

/** Overview · Bookings · More (owner removed Venues from the bar: it is in Overview → Manage). */
export default function AdminTabs() {
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.muted, tabBarStyle: { height: 68 + bottom, paddingTop: 8 } }}>
      <Tabs.Screen name="overview" options={{ title: t('admin.overview'), tabBarIcon: ({ color }) => <Feather name="bar-chart-2" size={22} color={color as string} /> }} />
      <Tabs.Screen name="find" options={{ title: t('tabs.bookings'), tabBarIcon: ({ color }) => <MaterialCommunityIcons name="ticket-confirmation-outline" size={23} color={color as string} /> }} />
      <Tabs.Screen name="more" options={{ title: t('admin.more'), tabBarIcon: ({ color }) => <Feather name="grid" size={22} color={color as string} /> }} />
    </Tabs>
  );
}
