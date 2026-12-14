import { Redirect, Stack } from 'expo-router';
import { useEffect } from 'react';

import { useBookings } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors } from '@/theme/tokens';

/** Signed-in customer area. Signing out anywhere inside drops back to Welcome. */
export default function CustomerLayout() {
  const user = useSession((s) => s.user);
  const hasProfile = useProfileStore((s) => !!(user && s.profiles[user.uid]));
  const uid = user?.uid;
  // The demo booking is added only once the saved bookings have loaded, or loading would overwrite it.
  useEffect(() => {
    if (!uid) return;
    const seed = () => useBookings.getState().seedDemo(uid);
    if (useBookings.persist.hasHydrated()) seed();
    else return useBookings.persist.onFinishHydration(seed);
  }, [uid]);
  if (!user || !hasProfile) return <Redirect href="/welcome" />;
  const sheet = { presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } } as const;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="book/coupon" options={sheet} />
      <Stack.Screen name="account/language" options={sheet} />
      <Stack.Screen name="account/ticket" options={sheet} />
      <Stack.Screen name="booking/[id]/rate" options={sheet} />
      <Stack.Screen name="booking/[id]/cancel" options={sheet} />
    </Stack>
  );
}
