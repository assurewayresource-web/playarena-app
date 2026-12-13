import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '@/theme/tokens';
import { fontFamily } from '@/theme/typography';

/** Active tab icon sits on a tinted pill, as in screen 12. */
const Pill = ({ focused, children }: { focused: boolean; children: ReactNode }) => (
  <View style={[styles.pill, focused && styles.pillActive]}>{children}</View>
);

/** Bottom tabs: Home · Bookings · Explore (§8.1 — no Account tab). */
export default function TabsLayout() {
  const { t, i18n } = useTranslation();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { height: 72 + bottom, paddingTop: 8, borderTopColor: colors.line, elevation: 0 },
        tabBarLabelStyle: {
          fontFamily: fontFamily('semibold', i18n.language === 'ta' ? 'tamil' : 'latin'),
          fontSize: 12,
          marginTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ focused, color }) => (
            <Pill focused={focused}>
              <Feather name="home" size={22} color={color as string} />
            </Pill>
          ),
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: t('tabs.bookings'),
          tabBarIcon: ({ focused, color }) => (
            <Pill focused={focused}>
              <MaterialCommunityIcons name="ticket-confirmation-outline" size={23} color={color as string} />
            </Pill>
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: t('tabs.explore'),
          tabBarIcon: ({ focused, color }) => (
            <Pill focused={focused}>
              <Feather name="search" size={22} color={color as string} />
            </Pill>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  pill: { width: 64, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  pillActive: { backgroundColor: colors.primary50 },
});
