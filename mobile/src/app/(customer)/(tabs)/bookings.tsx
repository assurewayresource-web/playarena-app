import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { slotStart } from '@/features/booking/cancellation';
import { bookingStatus, daysUntil, describeBooking, inDaysLabel, type BookingStatus } from '@/features/booking/view';
import { getLocation } from '@/features/location/catalog';
import { SPORT_CODES, type SportCode } from '@/features/profile/types';
import { dayFrom, freeHoursOn } from '@/features/venues/availability';
import { venuesInArea } from '@/features/venues/catalog';
import { formatHour, initials } from '@/lib/format';
import { useBookings, type Booking } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const SAMPLE_COVER = require('../../../../assets/images/sports/badminton-hall.jpg');
const TABS: BookingStatus[] = ['upcoming', 'completed', 'cancelled'];
const NONE: Booking[] = [];

/** Screens 26–27 — My bookings and its empty state. */
export default function Bookings() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const all = useBookings((s) => (user ? s.byUid[user.uid] : undefined)) ?? NONE;
  const [tab, setTab] = useState<BookingStatus>('upcoming');
  const [filterOpen, setFilterOpen] = useState(false);
  const [sport, setSport] = useState<SportCode | null>(null);
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  // Screen 32: ask once about a finished game, the next time Bookings is opened.
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      const due = (useBookings.getState().byUid[user.uid] ?? []).find(
        (b) => !b.rating && !b.ratePrompted && bookingStatus(b, new Date()) === 'completed',
      );
      if (!due) return;
      useBookings.getState().patch(user.uid, due.id, { ratePrompted: true });
      router.push({ pathname: '/booking/[id]/rate', params: { id: due.id } });
    }, [user]),
  );
  if (!profile) return null;

  const time = (b: Booking) => slotStart(b.date, b.startHour).getTime();
  const list = all
    .filter((b) => bookingStatus(b, now) === tab && (!sport || b.sport === sport))
    .sort((a, b) => (tab === 'upcoming' ? time(a) - time(b) : time(b) - time(a)));
  const upcomingCount = all.filter((b) => bookingStatus(b, now) === 'upcoming').length;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <AppText variant="sheetTitle" style={styles.flex} accessibilityRole="header">
          {t('tabs.bookings')}
        </AppText>
        <Pressable
          onPress={() => setFilterOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={t('bookings.filter')}
          accessibilityState={{ expanded: filterOpen }}
          style={styles.square}
        >
          <Feather name="filter" size={20} color={sport ? colors.primary : colors.ink} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/account')}
          accessibilityRole="button"
          accessibilityLabel={t('home.account')}
          style={styles.avatar}
        >
          <AppText variant="heading" weight="bold" color={colors.primary}>
            {initials(profile.fullName)}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {TABS.map((key) => (
          <Pressable
            key={key}
            onPress={() => setTab(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            style={[styles.tab, tab === key && styles.tabOn]}
          >
            <AppText variant="bodyLg" weight="semibold" color={tab === key ? colors.primary : colors.muted}>
              {key === 'upcoming' && upcomingCount > 0
                ? t('bookings.upcomingCount', { count: upcomingCount })
                : t(`bookings.${key}`)}
            </AppText>
          </Pressable>
        ))}
      </View>

      {filterOpen ? (
        <View style={styles.filters} accessibilityRole="radiogroup">
          <Chip label={t('search.all')} selected={!sport} onPress={() => setSport(null)} />
          {SPORT_CODES.map((code) => (
            <Chip key={code} label={t(`sports.${code}`)} selected={sport === code} onPress={() => setSport(code)} />
          ))}
        </View>
      ) : null}

      {list.length === 0 ? (
        <Empty tab={tab} now={now} locationId={profile.locationId} />
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
          {list.map((b, i) => {
            const d = describeBooking(b, t, ta);
            const next = tab === 'upcoming' && i === 0;
            const open = () => router.push({ pathname: '/booking/[id]', params: { id: b.id } });
            const badge =
              tab === 'upcoming' ? inDaysLabel(daysUntil(b, now), t) : t(`bookings.${tab}`);
            return (
              <Pressable key={b.id} onPress={open} accessibilityRole="button" accessibilityLabel={`${d.title}. ${d.date}, ${d.range}. ${d.venueName}`} style={[styles.card, tab === 'cancelled' && styles.dim]}>
                <View style={styles.photo}>
                  <Image source={d.venue?.photos[b.sport] ?? d.venue?.cover ?? SAMPLE_COVER} style={StyleSheet.absoluteFill} contentFit="cover" />
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Svg width="100%" height="100%">
                      <Defs>
                        <LinearGradient id="myBookingShade" x1="0" y1="0" x2="0" y2="1">
                          <Stop offset="0.2" stopColor={colors.ink} stopOpacity={0} />
                          <Stop offset="1" stopColor={colors.ink} stopOpacity={0.85} />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width="100%" height="100%" fill="url(#myBookingShade)" />
                    </Svg>
                  </View>
                  <View style={[styles.badge, next && styles.badgeNext]}>
                    <AppText variant="caption" weight="semibold" color={next ? colors.primary : colors.ink2}>
                      {badge}
                    </AppText>
                  </View>
                  <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={1} style={styles.photoTitle}>
                    {d.title}
                  </AppText>
                </View>
                <View style={styles.body}>
                  <AppText variant="bodyLg" weight="bold">
                    {d.date} · {d.range}
                  </AppText>
                  <AppText variant="body" color={colors.muted} numberOfLines={1}>
                    {d.venueName} · {b.id}
                  </AppText>
                  {tab === 'completed' ? (
                    b.rating ? (
                      <AppText variant="body" color={colors.muted} style={styles.rated}>
                        {t('rate.yours', { stars: b.rating.stars })}
                      </AppText>
                    ) : (
                      <Button
                        variant="outline"
                        label={t('rate.action')}
                        onPress={() => router.push({ pathname: '/booking/[id]/rate', params: { id: b.id } })}
                        style={styles.rate}
                      />
                    )
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Empty({ tab, now, locationId }: { tab: BookingStatus; now: Date; locationId: string | null }) {
  const { t, i18n } = useTranslation();
  const location = getLocation(locationId);
  const area = location ? (i18n.language === 'ta' ? location.nameTa : location.nameEn) : '';
  // The earliest free slot anywhere in the area, today.
  const hours = venuesInArea(locationId).flatMap((v) => v.sports.flatMap((s) => freeHoursOn(v, s, dayFrom(now, 0), now)));
  const hint =
    tab !== 'upcoming'
      ? t(`bookings.empty_${tab}Body`)
      : hours.length > 0
        ? t('bookings.openFrom', { area, time: formatHour(Math.min(...hours)) })
        : t('bookings.openTomorrow', { area });

  return (
    <View style={styles.empty}>
      <View style={styles.emptyCentre}>
        <View style={styles.emptyIcon}>
          <MaterialCommunityIcons name="ticket-confirmation-outline" size={44} color={colors.muted} />
        </View>
        <AppText variant="sheetTitle" align="center">
          {t(`bookings.empty_${tab}`)}
        </AppText>
        <AppText variant="bodyLg" color={colors.muted} align="center">
          {hint}
        </AppText>
        {tab === 'upcoming' ? (
          <Button label={t('bookings.bookSlot')} onPress={() => router.navigate('/home')} style={styles.book} />
        ) : null}
      </View>
      <Pressable onPress={() => router.push('/account/help')} accessibilityRole="button" style={styles.help}>
        <Feather name="help-circle" size={20} color={colors.ink} />
        <AppText variant="bodyLg" weight="semibold" style={styles.flex}>
          {t('bookings.cantFind')}
        </AppText>
        <Feather name="chevron-right" size={20} color={colors.ink} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 10 },
  square: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: 24, paddingHorizontal: gutter, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { paddingVertical: 12, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.primary },
  list: { padding: gutter, gap: 14 },
  card: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' },
  dim: { opacity: 0.7 },
  photo: { height: 120, justifyContent: 'flex-end' },
  photoTitle: { paddingHorizontal: 14, paddingBottom: 10 },
  body: { gap: 2, paddingHorizontal: 14, paddingVertical: 12 },
  badge: { position: 'absolute', top: 10, right: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.white },
  badgeNext: { backgroundColor: colors.primary50 },
  rate: { marginTop: 10 },
  rated: { marginTop: 6 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: gutter, paddingTop: 12 },
  empty: { flex: 1, padding: gutter },
  emptyCentre: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyIcon: { width: 96, height: 96, borderRadius: radius.sheet, backgroundColor: colors.bg2, alignItems: 'center', justifyContent: 'center' },
  book: { alignSelf: 'center', minWidth: 220, marginTop: 14 },
  help: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg3,
  },
});
