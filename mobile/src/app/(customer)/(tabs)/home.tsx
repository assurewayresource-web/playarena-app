import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { isTestBuild } from '@/lib/testBuild';
import { AppText } from '@/components/AppText';
import { SPORT_ICONS } from '@/components/SportChip';
import { slotStart } from '@/features/booking/cancellation';
import { bookingStatus, daysUntil, describeBooking, inDaysLabel } from '@/features/booking/view';
import { EVENTS } from '@/features/events/catalog';
import { featuredCoupon } from '@/features/booking/coupons';
import { dateKey } from '@/features/venues/availability';
import { useLiveEvents } from '@/features/events/load';
import { refreshLive } from '@/features/sync/refresh';
import { useFeed } from '@/features/notifications/useFeed';
import { CITY, getLocation } from '@/features/location/catalog';
import { SPORT_CODES, type SportCode } from '@/features/profile/types';
import { VENUES, venuesInArea, type ImageSource } from '@/features/venues/catalog';
import { initials } from '@/lib/format';
import { useBookings } from '@/stores/bookings';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const SPORT_PHOTOS: Record<SportCode, number> = {
  badminton: require('../../../../assets/images/venues/sports-complex-badminton.jpg'),
  table_tennis: require('../../../../assets/images/welcome-hero.jpg'),
  chess: require('../../../../assets/images/sports/chess.jpg'),
  boxing: require('../../../../assets/images/sports/boxing.jpg'),
};
const VENUE_GAP = 12;

/** Screens 12–13 — Home. */
type HomeEvent = { id: string; title: string; body: string; date: string; venueName: string; image: ImageSource };
const SAMPLE_COVER: ImageSource = require('../../../../assets/images/sports/badminton-hall.jpg');

export default function Home() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const bookings = useBookings((s) => (user ? s.byUid[user.uid] : undefined));
  const liveEvents = useLiveEvents((s) => s.events);
  // Pull down to fetch what admins changed; the venue list is read in place, so redraw afterwards.
  const [refreshing, setRefreshing] = useState(false);
  const pull = () => {
    setRefreshing(true);
    void refreshLive(true).finally(() => setRefreshing(false));
  };
  const { unread } = useFeed(new Date());
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(() => new Date());
  // Slots and the greeting depend on the time: refresh whenever Home comes back into view.
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  if (!profile) return null; // the group layout redirects

  const location = getLocation(profile.locationId);
  const area = location ? (ta ? location.nameTa : location.nameEn) : '';
  const venues = venuesInArea(profile.locationId);
  // One featured card per sport, each a different venue where possible: real listed venues first, then the
  // top rated.
  const featured = SPORT_CODES.reduce<{ code: (typeof SPORT_CODES)[number]; venue: (typeof venues)[number] }[]>((picked, code) => {
    const used = (v: (typeof venues)[number]) => Number(picked.some((p) => p.venue.id === v.id));
    const [venue] = venues
      .filter((v) => v.sports.some((s) => s.code === code))
      .sort((a, b) => used(a) - used(b) || Number(!!b.listed) - Number(!!a.listed) || (b.rating ?? 0) - (a.rating ?? 0));
    return venue ? [...picked, { code, venue }] : picked;
  }, []);
  // Cards scroll sideways; leave part of the next one visible. A lone card fills the row.
  const venueWidth = featured.length > 1 ? Math.round((width - gutter * 2) * 0.82) : width - gutter * 2;
  // Sports picked during setup, in the order chosen (§8.2 #8).
  const mySports = profile.sports.map((code) => ({
    code,
    venues: venues.filter((v) => v.sports.some((s) => s.code === code)).length,
  }));
  // Events admins posted. Only when there are none do test builds show the made-up samples (no on-screen label, owner request).
  const posted = liveEvents.filter((e) => e.locationId === profile.locationId);
  const eventDate = (date: Date) => date.toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'long' });
  const events: HomeEvent[] = posted.length
    ? posted.map((e) => {
        const venue = VENUES.find((v) => v.id === e.venueId);
        const [y, m, d] = e.startsOn.split('-').map(Number);
        return {
          id: e.id,
          title: ta ? e.titleTa : e.titleEn,
          body: (ta ? e.descriptionTa : e.descriptionEn) ?? t('home.eventBody'),
          date: eventDate(new Date(y, m - 1, d)),
          venueName: venue ? (ta ? venue.nameTa : venue.nameEn) : (e.venueName ?? ''),
          image: e.imageUrl ? { uri: e.imageUrl } : ((e.sport && venue?.photos[e.sport]) || venue?.cover || SAMPLE_COVER),
        };
      })
    : isTestBuild
      ? EVENTS.filter((e) => e.locationId === profile.locationId)
          .sort((a, b) => a.inDays - b.inDays)
          .map((e) => {
            const venue = VENUES.find((v) => v.id === e.venueId);
            return {
              id: e.id,
              title: ta ? e.titleTa : e.titleEn,
              body: t('home.eventBody'),
              date: eventDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + e.inDays)),
              venueName: venue ? (ta ? venue.nameTa : venue.nameEn) : '',
              image: venue?.photos[e.sport] ?? venue?.cover ?? e.image,
            };
          })
      : [];

  // The advertised offer is whichever coupon admins currently have running.
  const offer = featuredCoupon(dateKey(now));
  const offerTitle = offer ? (offer.percent ? t('coupon.generic_percent', { pct: offer.percent }) : t('coupon.generic_flat', { amount: Math.round((offer.flat ?? 0) / 100) })) : '';

  const hour = now.getHours();
  const greeting = hour < 12 ? 'home.morning' : hour < 17 ? 'home.afternoon' : 'home.evening';
  const firstName = profile.fullName.trim().split(/\s+/)[0];
  // The next booking still to be played.
  const [upcoming] = (bookings ?? [])
    .filter((x) => bookingStatus(x, now) === 'upcoming')
    .sort((x, y) => slotStart(x.date, x.startHour).getTime() - slotStart(y.date, y.startHour).getTime());
  const next = upcoming ? describeBooking(upcoming, t, ta) : null;
  const openSport = (code: SportCode) => router.push({ pathname: '/sport/[code]', params: { code } });

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.push({ pathname: '/location', params: { from: 'home' } })}
          accessibilityRole="button"
          accessibilityLabel={t('home.changeArea')}
          style={styles.place}
        >
          <View style={styles.squareButton}>
            <Feather name="map-pin" size={20} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText variant="body" color={colors.muted} numberOfLines={1}>
              {ta ? CITY.ta : CITY.en}
            </AppText>
            <View style={styles.inline}>
              <AppText variant="heading" weight="bold" numberOfLines={1}>
                {area}
              </AppText>
              <Feather name="chevron-down" size={18} color={colors.ink} />
            </View>
          </View>
        </Pressable>
        <Pressable
          onPress={() => router.push('/account/notifications')}
          accessibilityRole="button"
          accessibilityLabel={t('home.notifications')}
          style={styles.squareButton}
        >
          <Feather name="bell" size={20} color={colors.ink} />
          {unread.size > 0 ? <View style={styles.unread} /> : null}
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pull} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        <AppText variant="sheetTitle" accessibilityRole="header">
          {t(greeting, { name: firstName })}
        </AppText>

        <Pressable
          onPress={() => router.push({ pathname: '/explore', params: { focus: '1' } })}
          accessibilityRole="search"
          accessibilityLabel={t('home.search')}
          style={styles.search}
        >
          <Feather name="search" size={20} color={colors.muted2} />
          <AppText variant="bodyLg" color={colors.muted2} style={styles.flex}>
            {t('home.search')}
          </AppText>
          <Feather name="sliders" size={20} color={colors.ink} />
        </Pressable>

        <SectionTitle title={t('home.bookBySport')} />
        <View style={styles.tiles}>
          {SPORT_CODES.map((code) => (
              <Pressable
                key={code}
                onPress={() => openSport(code)}
                accessibilityRole="button"
                accessibilityLabel={t(`sports.${code}`)}
                style={({ pressed }) => [styles.tile, pressed && { backgroundColor: colors.bg3 }]}
              >
                <View style={styles.iconTile}>
                  <MaterialCommunityIcons name={SPORT_ICONS[code]} size={26} color={colors.primary} />
                </View>
                <AppText variant="body" weight="bold" align="center" numberOfLines={2} style={styles.tileName}>
                  {code === 'table_tennis' ? t('home.shortTT') : t(`sports.${code}`)}
                </AppText>
              </Pressable>
          ))}
        </View>

        {/* The whole section appears only when something is booked. */}
        {upcoming && next ? (
          <>
            <SectionTitle title={t('home.upcoming')} action={t('home.viewAll')} onAction={() => router.push('/bookings')} />
            <Pressable
              onPress={() => router.push({ pathname: '/booking/[id]', params: { id: upcoming.id } })}
              accessibilityRole="button"
              style={styles.booking}
            >
              <View style={styles.bookingIcon}>
                <MaterialCommunityIcons name={SPORT_ICONS[upcoming.sport]} size={24} color={colors.white} />
              </View>
              <View style={styles.flex}>
                <AppText variant="heading" weight="bold" numberOfLines={1} style={styles.bookingTitle}>
                  {next.venueName}
                </AppText>
                <AppText variant="caption" color={colors.muted} numberOfLines={1} style={styles.bookingSub}>
                  {next.date} · {next.range}
                </AppText>
              </View>
              <View style={styles.inDays}>
                <AppText variant="caption" weight="semibold" color={colors.primary}>
                  {inDaysLabel(daysUntil(upcoming, now), t)}
                </AppText>
              </View>
            </Pressable>
          </>
        ) : null}

        <SectionTitle title={t('home.featured')} />
        {featured.length === 0 ? (
          <View style={styles.emptyCard}>
            <AppText variant="body" color={colors.muted} align="center">
              {t('home.noVenues')}
            </AppText>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={venueWidth + VENUE_GAP}
            decelerationRate="fast"
            style={styles.venueScroll}
            contentContainerStyle={styles.venueList}
          >
            {featured.map(({ code, venue }) => (
              <Pressable
                key={code}
                onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venue.id, sport: code } })}
                accessibilityRole="button"
                accessibilityLabel={`${t(`sports.${code}`)}. ${ta ? venue.nameTa : venue.nameEn}`}
                style={[styles.venueCard, { width: venueWidth }]}
              >
                <Image source={SPORT_PHOTOS[code]} style={styles.cover} contentFit="cover" />
                {venue.rating ? (
                  <View style={styles.ratingBadge}>
                    <MaterialCommunityIcons name="star" size={16} color={colors.accent} />
                    <AppText variant="body" weight="semibold" color={colors.white}>
                      {venue.rating}
                    </AppText>
                  </View>
                ) : null}
                <View style={styles.venueRow}>
                  <View style={styles.flex}>
                    <AppText variant="heading" weight="bold" numberOfLines={1}>
                      {t(`sports.${code}`)}
                    </AppText>
                    <AppText variant="body" color={colors.muted} numberOfLines={1}>
                      {ta ? venue.nameTa : venue.nameEn}
                    </AppText>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <SectionTitle title={t('home.yourSports')} />
        <View style={styles.sportGrid}>
          {mySports.map(({ code, venues: count }) => (
            <Pressable
              key={code}
              onPress={() => openSport(code)}
              accessibilityRole="button"
              accessibilityLabel={`${t(`sports.${code}`)}. ${t('home.venueCount', { count })}`}
              style={styles.sportCard}
            >
              <Image source={SPORT_PHOTOS[code]} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={styles.sportLabel}>
                <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={1}>
                  {t(`sports.${code}`)}
                </AppText>
                <AppText variant="caption" color={colors.white}>
                  {t('home.venueCount', { count })}
                </AppText>
              </View>
            </Pressable>
          ))}
        </View>

        {events.length > 0 ? (
          <>
            <SectionTitle title={t('home.events')} />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.venueScroll}
              contentContainerStyle={styles.venueList}
            >
              {events.map((e) => {
                return (
                  <Pressable
                    key={e.id}
                    onPress={() => Alert.alert(e.title, e.body)}
                    accessibilityRole="button"
                    style={styles.event}
                  >
                    <View style={styles.eventPhoto}>
                      <Image source={e.image} style={StyleSheet.absoluteFill} contentFit="cover" />
                      {/* Darkens the bottom so the white text stays readable, as on the venue cards. */}
                      <View style={StyleSheet.absoluteFill} pointerEvents="none">
                        <Svg width="100%" height="100%">
                          <Defs>
                            <LinearGradient id="eventShade" x1="0" y1="0" x2="0" y2="1">
                              <Stop offset="0.2" stopColor={colors.ink} stopOpacity={0} />
                              <Stop offset="1" stopColor={colors.ink} stopOpacity={0.85} />
                            </LinearGradient>
                          </Defs>
                          <Rect x="0" y="0" width="100%" height="100%" fill="url(#eventShade)" />
                        </Svg>
                      </View>
                      <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={2} style={styles.eventTitle}>
                        {e.title}
                      </AppText>
                    </View>
                    <View style={styles.eventBody}>
                      <AppText variant="body" weight="semibold" color={colors.ink}>
                        {e.date}
                      </AppText>
                      <AppText variant="body" color={colors.muted} numberOfLines={1}>
                        {e.venueName}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        {offer ? <SectionTitle title={t('home.offers')} /> : null}
        {offer ? (
        <Pressable onPress={() => Alert.alert(offerTitle, t('home.offerHow', { code: offer.code }))} accessibilityRole="button" style={styles.offer}>
          <View style={styles.offerIcon}>
            <MaterialCommunityIcons name="percent-circle-outline" size={28} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText variant="heading" weight="bold">
              {offerTitle}
            </AppText>
            <AppText variant="body" weight="medium" color={colors.primary}>
              {t('home.offerBody', { code: offer.code })}
            </AppText>
          </View>
          <Feather name="chevron-right" size={22} color={colors.primary} />
        </Pressable>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <AppText variant="heading" weight="bold" accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </AppText>
      {action ? (
        <Pressable onPress={onAction} accessibilityRole="button" hitSlop={10}>
          <AppText variant="body" weight="bold" color={colors.primary}>
            {action}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: gutter,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  place: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  squareButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unread: { position: 'absolute', top: 10, right: 11, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.error },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: gutter, paddingTop: 16, paddingBottom: 28 },
  search: {
    height: 56,
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.bg3,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 12, gap: 12 },
  sectionTitle: { flex: 1 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 2,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
  },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileName: { marginTop: 10, fontSize: 13 },
  emptyCard: { padding: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  // Bleeds to the screen edges so cards slide under the page margin.
  venueScroll: { marginHorizontal: -gutter },
  booking: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
  },
  // Smaller type so the event name and venue each stay on one line.
  bookingTitle: { fontSize: 14 },
  bookingSub: { fontSize: 11 },
  bookingIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inDays: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primary200,
    backgroundColor: colors.primary50,
  },
  venueList: { gap: VENUE_GAP, paddingHorizontal: gutter },
  venueCard: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  cover: { width: '100%', height: 130 },
  venueRow: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 14 },
  sportGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: VENUE_GAP },
  sportCard: {
    flexBasis: '45%',
    flexGrow: 1,
    height: 130,
    justifyContent: 'flex-end',
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.ink,
  },
  sportLabel: { paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.scrim },
  event: { width: 260, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' },
  eventPhoto: { height: 140, justifyContent: 'flex-end' },
  eventTitle: { padding: 14 },
  eventBody: { gap: 2, paddingHorizontal: 14, paddingVertical: 12 },
  ratingBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.scrim,
  },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.primary200,
    backgroundColor: colors.primary50,
  },
  offerIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
