import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { IconButton } from '@/components/IconButton';
import type { SportCode } from '@/features/profile/types';
import { nextFreeHour } from '@/features/venues/availability';
import { openDirections } from '@/features/booking/ticket';
import { getVenue, getVenueSport, KNOWN_AMENITIES, venueGallery, type Amenity } from '@/features/venues/catalog';
import { formatHour, slotRange } from '@/lib/format';
import { useDiscover } from '@/stores/discover';
import { colors, gutter, radius } from '@/theme/tokens';

const PHOTO_HEIGHT = 300;
const ABOUT_LINES = 3;

/** Screens 17–18 — Venue details (one scrolling page; the compact header of 18 appears once the photo is gone). */
export default function VenueDetails() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { id, sport: sportParam } = useLocalSearchParams<{ id: string; sport?: string }>();
  const { width } = useWindowDimensions();
  const venue = getVenue(id);
  const [code, setCode] = useState<SportCode | undefined>(
    () => (getVenueSport(venue, sportParam) ?? venue?.sports[0])?.code,
  );
  const [photo, setPhoto] = useState(0);
  const [compact, setCompact] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  const saved = useDiscover((s) => !!venue && s.favourites.includes(venue.id));
  const toggleFavourite = useDiscover((s) => s.toggleFavourite);

  const sport = getVenueSport(venue, code);
  if (!venue || !sport) return <Redirect href="/home" />;

  const name = ta ? venue.nameTa : venue.nameEn;
  const address = ta ? venue.addressTa : venue.addressEn;
  const sportName = t(`sports.${sport.code}`);
  const photos = venueGallery(venue, sport.code);
  const hour = now.getHours();
  const openNow = hour >= venue.opens && hour < venue.closes;
  const about = ta ? sport.aboutTa : sport.aboutEn;

  const book = (court?: number) =>
    router.push({
      pathname: '/book/[venueId]',
      params: { venueId: venue.id, sport: sport.code, ...(court !== undefined ? { court: String(court) } : {}) },
    });
  const directions = () => openDirections(venue);
  const share = () =>
    void Share.share({ message: t('venueDetail.shareMessage', { name, address, sport: sportName, price: sport.price }) });
  const heart = (
    <Pressable
      onPress={() => toggleFavourite(venue.id)}
      accessibilityRole="button"
      accessibilityLabel={t(saved ? 'venueDetail.unsave' : 'venueDetail.save')}
      accessibilityState={{ selected: saved }}
      style={styles.square}
    >
      <MaterialCommunityIcons name={saved ? 'heart' : 'heart-outline'} size={22} color={saved ? colors.error : colors.ink} />
    </Pressable>
  );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.flex}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => setCompact(e.nativeEvent.contentOffset.y > PHOTO_HEIGHT - 40)}
        contentContainerStyle={styles.scroll}
      >
        <View style={{ height: PHOTO_HEIGHT }}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPhoto(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {photos.map((src, i) => (
              <Image
                key={typeof src === 'number' ? src : src.uri}
                source={src}
                style={{ width, height: PHOTO_HEIGHT }}
                contentFit="cover"
                accessibilityLabel={t('venueDetail.photo', { n: i + 1, total: photos.length })}
              />
            ))}
          </ScrollView>
          <View style={styles.photoBar} pointerEvents="box-none">
            <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={() => router.back()} />
            <View style={styles.flex} pointerEvents="none" />
            {heart}
            <Pressable onPress={share} accessibilityRole="button" accessibilityLabel={t('venueDetail.share')} style={styles.square}>
              <Feather name="share" size={20} color={colors.ink} />
            </Pressable>
          </View>
          {photos.length > 1 ? (
            <View style={styles.counter} pointerEvents="none">
              <AppText variant="caption" weight="semibold" color={colors.white}>
                {photo + 1} / {photos.length}
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <View style={styles.statusRow}>
            <View style={[styles.openPill, !openNow && styles.closedPill]}>
              <AppText variant="caption" weight="semibold" color={openNow ? colors.success : colors.error}>
                {openNow
                  ? t('venueDetail.openNow', { time: formatHour(venue.closes) })
                  : t('venueDetail.closedNow', { time: formatHour(venue.opens) })}
              </AppText>
            </View>
            <View style={styles.flex} />
            {venue.rating ? (
              <>
                <MaterialCommunityIcons name="star" size={16} color={colors.accent} />
                <AppText variant="body" weight="bold">
                  {venue.rating}
                </AppText>
              </>
            ) : null}
          </View>

          <AppText variant="title" accessibilityRole="header" style={styles.name}>
            {name}
          </AppText>
          <View style={styles.addressRow}>
            <Feather name="map-pin" size={15} color={colors.muted} />
            <AppText variant="body" color={colors.muted} style={styles.flex}>
              {address}
            </AppText>
          </View>

          {venue.sports.length > 1 ? (
            <View style={styles.segment} accessibilityRole="tablist">
              {venue.sports.map((s) => {
                const on = s.code === sport.code;
                return (
                  <Pressable
                    key={s.code}
                    onPress={() => setCode(s.code)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={[styles.segmentItem, on && styles.segmentOn]}
                  >
                    <AppText variant="body" weight={on ? 'bold' : 'medium'} color={on ? colors.ink : colors.muted} numberOfLines={1}>
                      {s.code === 'table_tennis' ? t('home.shortTT') : t(`sports.${s.code}`)}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <View style={styles.courts}>
            {Array.from({ length: sport.units }, (_, c) => {
              const next = nextFreeHour(venue, sport.code, c, now, now);
              return (
                <Pressable
                  key={c}
                  onPress={() => book(c)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.court, pressed && styles.pressed]}
                >
                  <AppText variant="bodyLg" weight="bold">
                    {t(`venueDetail.unit_${sport.code}`, { n: c + 1 })}
                  </AppText>
                  <AppText variant="body" color={next !== null ? colors.success : colors.error}>
                    {next !== null ? t('venueDetail.nextFree', { time: slotRange(next) }) : t('venueDetail.fullToday')}
                  </AppText>
                </Pressable>
              );
            })}
          </View>

          {venue.amenities.length ? (
            <Section title={t('venueDetail.amenitiesTitle')}>
              <View style={styles.wrap}>
                {venue.amenities.map((a) => (
                  <Chip key={a} label={(KNOWN_AMENITIES as readonly string[]).includes(a) ? t(`venueDetail.amenities.${a as Amenity}`) : a} role="text" />
                ))}
              </View>
            </Section>
          ) : null}

          <Section title={t('venueDetail.about')}>
            <AppText variant="bodyLg" color={colors.ink2} numberOfLines={aboutOpen ? undefined : ABOUT_LINES}>
              {about}
            </AppText>
            <Pressable onPress={() => setAboutOpen((v) => !v)} accessibilityRole="button" hitSlop={8}>
              <AppText variant="bodyLg" weight="semibold" color={colors.primary} style={styles.readMore}>
                {t(aboutOpen ? 'venueDetail.readLess' : 'venueDetail.readMore')}
              </AppText>
            </Pressable>
          </Section>

          <Section title={t('venueDetail.includedTitle')}>
            {sport.included.map((item) => (
              <View key={item} style={styles.included}>
                <View style={styles.check}>
                  <Feather name="check" size={14} color={colors.white} />
                </View>
                <AppText variant="bodyLg" style={styles.flex}>
                  {t(`venueDetail.included.${item}`)}
                </AppText>
              </View>
            ))}
          </Section>

          {sport.equipment.length > 0 ? (
            <Section title={t('venueDetail.equipment')}>
              <View style={styles.equipment}>
                {sport.equipment.map((e) => (
                  <View key={e.id} style={styles.equipItem}>
                    <AppText variant="bodyLg" weight="medium" style={styles.flex} numberOfLines={1}>
                      {ta ? e.nameTa : e.nameEn}
                    </AppText>
                    <AppText variant="bodyLg" weight="bold">
                      ₹{e.price}
                    </AppText>
                  </View>
                ))}
              </View>
            </Section>
          ) : null}

          <Section title={t('venueDetail.policy')}>
            <PolicyRow cells={[t('venueDetail.policyWhen'), t('venueDetail.policyCharge'), t('venueDetail.policyRefund')]} head />
            <PolicyRow cells={[t('venueDetail.policy24'), '10%', '90%']} />
            <PolicyRow cells={[t('venueDetail.policy6'), '50%', '50%']} />
            <PolicyRow cells={[t('venueDetail.policyLess'), '—', t('venueDetail.notAllowed')]} />
          </Section>

          <Section title={t('venueDetail.location')}>
            <Pressable onPress={directions} accessibilityRole="button" accessibilityLabel={t('venueDetail.directions')} style={styles.map}>
              <View style={[styles.road, styles.roadH, { top: '30%' }]} />
              <View style={[styles.road, styles.roadH, { top: '70%' }]} />
              <View style={[styles.road, styles.roadV, { left: '30%' }]} />
              <View style={[styles.road, styles.roadV, { left: '68%' }]} />
              <MaterialCommunityIcons name="map-marker" size={40} color={colors.primary} />
            </Pressable>
            <Button
              label={t('venueDetail.directions')}
              variant="outline"
              onPress={directions}
              icon={<Feather name="navigation" size={18} color={colors.ink} />}
              style={styles.directions}
            />
          </Section>
        </View>
      </ScrollView>

      {compact ? (
        <View style={styles.compact}>
          <IconButton icon="chevron-left" accessibilityLabel={t('common.back')} onPress={() => router.back()} />
          <View style={styles.flex}>
            <AppText variant="heading" weight="bold" numberOfLines={1}>
              {name}
            </AppText>
            <AppText variant="body" color={colors.muted} numberOfLines={1}>
              {t('venueDetail.hours', { sport: sportName, from: formatHour(venue.opens), to: formatHour(venue.closes) })}
            </AppText>
          </View>
          {heart}
        </View>
      ) : null}
      </View>

      <View style={styles.bottomBar}>
        <View style={styles.flex}>
          <AppText variant="body" color={colors.muted}>
            {t('venueDetail.startingFrom')}
          </AppText>
          <AppText variant="sheetTitle">
            ₹{sport.price}
            <AppText variant="body" color={colors.muted}>
              {' '}
              {t('venueDetail.perHour')}
            </AppText>
          </AppText>
        </View>
        <Button label={t('venueDetail.checkAvailability')} onPress={() => book()} style={styles.cta} />
      </View>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="body" weight="semibold" color={colors.muted} accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

function PolicyRow({ cells, head }: { cells: [string, string, string]; head?: boolean }) {
  const v = head ? 'caption' : 'body';
  const c = head ? colors.muted : colors.ink;
  return (
    <View style={[styles.policyRow, head && styles.policyHead]}>
      <AppText variant={v} color={c} style={styles.policyWhen}>
        {cells[0]}
      </AppText>
      <AppText variant={v} color={c} align="right" style={styles.policyCell}>
        {cells[1]}
      </AppText>
      <AppText variant={v} color={c} align="right" style={styles.policyCell}>
        {cells[2]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  scroll: { paddingBottom: 24 },
  square: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoBar: {
    position: 'absolute',
    top: 12,
    left: gutter,
    right: gutter,
    flexDirection: 'row',
    gap: 10,
  },
  counter: {
    position: 'absolute',
    right: gutter,
    bottom: 36,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.scrim,
  },
  body: {
    marginTop: -24,
    paddingHorizontal: gutter,
    paddingTop: 20,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.bg,
  },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  openPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#ABEFC6',
    backgroundColor: colors.successBg,
  },
  closedPill: { borderColor: '#FECDCA', backgroundColor: colors.errorBg },
  name: { marginTop: 10 },
  addressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  segment: {
    flexDirection: 'row',
    marginTop: 18,
    padding: 4,
    borderRadius: radius.md,
    backgroundColor: colors.bg2,
  },
  segmentItem: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, paddingHorizontal: 4 },
  segmentOn: {
    backgroundColor: colors.white,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  courts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 16 },
  court: {
    flexBasis: '45%',
    flexGrow: 1,
    gap: 4,
    padding: 16,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
  },
  pressed: { backgroundColor: colors.bg3 },
  section: { marginTop: 26 },
  sectionTitle: { marginBottom: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  readMore: { marginTop: 4 },
  included: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  equipment: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  equipItem: {
    flexBasis: '45%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    height: 54,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  policyHead: { paddingTop: 0 },
  policyWhen: { flex: 2 },
  policyCell: { flex: 1 },
  map: {
    height: 120,
    borderRadius: radius.xl,
    backgroundColor: colors.bg2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  road: { position: 'absolute', backgroundColor: colors.white },
  roadH: { left: 0, right: 0, height: 8 },
  roadV: { top: 0, bottom: 0, width: 8 },
  directions: { marginTop: 12 },
  compact: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: gutter,
    paddingVertical: 10,
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: gutter,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
  cta: { flex: 1.3 },
});
