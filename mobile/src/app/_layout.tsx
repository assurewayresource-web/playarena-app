import '@/i18n';

import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { loadBookedSlots } from '@/features/booking/remote';
import { loadRules } from '@/features/rules/load';
import { loadEvents } from '@/features/events/load';
import { loadLocations } from '@/features/location/load';
import { startForegroundRefresh } from '@/features/sync/refresh';
import { loadCatalog } from '@/features/venues/load';
import { startSessionListener } from '@/stores/session';
import { colors } from '@/theme/tokens';
import { fontAssets } from '@/theme/typography';

// Keep the native splash up until fonts are ready; the JS splash (src/app/index.tsx) takes over.
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 200, fade: true });

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...fontAssets,
    ...Feather.font,
    ...MaterialCommunityIcons.font,
  });

  // Screens read venues synchronously, so they are fetched once before the first screen.
  const [catalogReady, setCatalogReady] = useState(false);
  useEffect(() => {
    void Promise.all([loadCatalog().then(loadLocations), loadBookedSlots(), loadRules(), loadEvents()]).finally(() => setCatalogReady(true));
  }, []);

  useEffect(() => startSessionListener(), []);
  useEffect(() => startForegroundRefresh(), []);

  const ready = (fontsLoaded || !!fontError) && catalogReady;
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
          {/* Signed-in setup. Replacing into this group drops the whole auth stack, so Back can't return to Verify. */}
          <Stack.Screen name="(profile)" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
