import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BookingHeader } from '@/components/BookingHeader';
import { Button } from '@/components/Button';
import { formatRupees, quote } from '@/features/booking/pricing';
import { shortDate, useHoldSeconds } from '@/features/booking/useHold';
import {
  dateKey,
  dayFrom,
  dayPart,
  slotState,
  type DayPart,
} from '@/features/venues/availability';
import { bookingHourPrices, getVenue, getVenueSport, slotPrice, venueHours, type Venue, type VenueSport } from '@/features/venues/catalog';
import { ageOn, slotRange } from '@/lib/format';
import { RULES } from '@/features/rules/rules';
import { loadBookedSlots } from '@/features/booking/remote';
import { useNow } from '@/lib/useNow';
import { useBooking } from '@/stores/booking';
import { useProfileStore } from '@/stores/profile';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const PARTS: DayPart[] = ['morning', 'afternoon', 'evening'];
const COLUMNS = 3;
const CELL_GAP = 10;

type Selection = { start: number; hours: number } | null;

const clampInt = (raw: string | undefined, min: number, max: number) => {
  const n = Number(raw);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : null;
};

/** Screen 19 — Select date & time. */
export default function SelectSlot() {
  const params = useLocalSearchParams<{ venueId: string; sport?: string; day?: string; hour?: string; court?: string }>();
  const venue = getVenue(params.venueId);
  const sport = getVenueSport(venue, params.sport) ?? venue?.sports[0];
  if (!venue || !sport) return <Redirect href="/home" />;
  return <SlotPicker venue={venue} sport={sport} params={params} />;
}

function SlotPicker({
  venue,
  sport,
  params,
}: {
  venue: Venue;
  sport: VenueSport;
  params: { day?: string; hour?: string; court?: string };
}) {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { width } = useWindowDimensions();
  // Re-check "past" slots every 30 s so an hour that starts while the screen is open stops being bookable.
  const now = useNow(30_000);
  // Fresh picture of what others have booked; the state change redraws the grid.
  const [, setSlotsLoadedAt] = useState(0);
  useEffect(() => void loadBookedSlots().then(() => setSlotsLoadedAt(Date.now())), []);
  const user = useSession((s) => s.user);
  const profile = useProfileStore((s) => (user ? s.profiles[user.uid] : undefined));
  const hold = useBooking((s) => s.hold);
  const placeHold = useBooking((s) => s.placeHold);
  const release = useBooking((s) => s.release);
  const holdSeconds = useHoldSeconds();

  const [day, setDay] = useState(() => clampInt(params.day, 0, RULES.advanceDays - 1) ?? 0);
  const [court, setCourt] = useState(() => {
    const fromParam = clampInt(params.court, 0, sport.units - 1);
    if (fromParam !== null) return fromParam;
    const hour = clampInt(params.hour, venue.opens, venue.closes - 1);
    if (hour === null) return 0;
    // A slot chip was tapped: open the first court that has it free.
    const date = dayFrom(new Date(), day);
    const free = Array.from({ length: sport.units }, (_, c) => c).find(
      (c) => slotState(venue, sport.code, c, date, hour, new Date()) === 'free',
    );
    return free ?? 0;
  });
  const [sel, setSel] = useState<Selection>(() => {
    const hour = clampInt(params.hour, venue.opens, venue.closes - 1);
    if (hour === null) return null;
    return slotState(venue, sport.code, court, dayFrom(new Date(), day), hour, new Date()) === 'free'
      ? { start: hour, hours: 1 }
      : null;
  });

  // A hold from another venue/sport is stale; the hold for this checkout ends when the user leaves the flow.
  useEffect(() => {
    const h = useBooking.getState().hold;
    if (h && (h.venueId !== venue.id || h.sport !== sport.code)) release();
    return () => release();
  }, [venue.id, sport.code, release]);
  // Hours removed on Review (trash icon) show up here when the user comes back (adjusting state during render).
  const [seenHold, setSeenHold] = useState(hold);
  if (hold !== seenHold) {
    setSeenHold(hold);
    const onScreen = hold && hold.venueId === venue.id && hold.sport === sport.code && hold.court === court;
    if (onScreen && hold.date === dateKey(dayFrom(new Date(), day))) setSel({ start: hold.startHour, hours: hold.hours });
  }

  const date = dayFrom(now, day);
  const cellWidth = Math.floor((width - gutter * 2 - CELL_GAP * (COLUMNS - 1)) / COLUMNS);
  const unitTitle = t(`book.unitTitle_${sport.code}`);
  const courtName = t(`venueDetail.unit_${sport.code}`, { n: court + 1 });
  const venueName = ta ? venue.nameTa : venue.nameEn;
  const hours = venueHours(venue);
  const anyFree = hours.some((h) => slotState(venue, sport.code, court, date, h, now) === 'free');
  // Drop a selection that went stale (e.g. its hour started while the screen was open).
  const selection =
    sel && Array.from({ length: sel.hours }, (_, i) => sel.start + i).every((h) => slotState(venue, sport.code, court, date, h, now) === 'free')
      ? sel
      : null;
  const total = selection ? quote(bookingHourPrices(sport, dateKey(date), selection.start, selection.hours), selection.hours).total : 0;
  // Expiry itself is handled on Review (it alerts and comes back here); an expired hold just hides the timer.
  const showHold = hold && hold.venueId === venue.id && hold.sport === sport.code && holdSeconds ? holdSeconds : null;

  const toggle = (h: number) => {
    setSel((s) => {
      if (!s) return { start: h, hours: 1 };
      const end = s.start + s.hours - 1;
      if (h >= s.start && h <= end) {
        if (s.hours === 1) return null;
        if (h === s.start) return { start: s.start + 1, hours: s.hours - 1 };
        if (h === end) return { start: s.start, hours: s.hours - 1 };
        return { start: h, hours: 1 };
      }
      if (h === s.start - 1 || h === end + 1) {
        if (s.hours >= RULES.maxHoursPerDay) {
          Alert.alert(t('book.maxHoursTitle', { count: RULES.maxHoursPerDay }), t('book.maxHoursBody', { count: RULES.maxHoursPerDay }));
          return s;
        }
        return { start: Math.min(s.start, h), hours: s.hours + 1 };
      }
      return { start: h, hours: 1 };
    });
  };

  const onContinue = () => {
    if (!selection) return;
    if (profile?.dob && ageOn(profile.dob) < sport.minAge) {
      Alert.alert(t('book.tooYoungTitle'), t('book.tooYoungBody', { sport: t(`sports.${sport.code}`), age: sport.minAge }));
      return;
    }
    placeHold(
      { venueId: venue.id, sport: sport.code, court, date: dateKey(date), startHour: selection.start, hours: selection.hours },
      Math.min(2, sport.maxPlayers),
    );
    router.push('/book/review');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <BookingHeader
        title={`${t(`sports.${sport.code}`)} · ${courtName}`}
        subtitle={`${shortDate(date, t, ta)} · ${venueName}`}
        step={0}
        holdSeconds={showHold}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AppText variant="heading" weight="bold" accessibilityRole="header">
          {t('book.date')}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.dates}>
          {Array.from({ length: RULES.advanceDays }, (_, i) => {
            const d = dayFrom(now, i);
            const on = i === day;
            return (
              <Pressable
                key={i}
                onPress={() => {
                  setDay(i);
                  setSel(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={shortDate(d, t, ta)}
                style={[styles.date, on && styles.dateOn]}
              >
                <AppText variant="body" color={on ? colors.white : colors.ink2} numberOfLines={1}>
                  {t(`sport.wd${d.getDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6}`)}
                </AppText>
                <AppText variant="sheetTitle" color={on ? colors.white : colors.ink}>
                  {d.getDate()}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        {sport.units > 1 ? (
          <>
            <AppText variant="heading" weight="bold" accessibilityRole="header" style={styles.heading}>
              {unitTitle}
            </AppText>
            <View style={styles.segment} accessibilityRole="radiogroup">
              {Array.from({ length: sport.units }, (_, c) => {
                const on = c === court;
                return (
                  <Pressable
                    key={c}
                    onPress={() => {
                      setCourt(c);
                      setSel(null);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    style={[styles.segmentItem, on && styles.segmentOn]}
                  >
                    <AppText variant="bodyLg" weight={on ? 'semibold' : 'medium'} color={on ? colors.ink : colors.muted}>
                      {t(`venueDetail.unit_${sport.code}`, { n: c + 1 })}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        <View style={[styles.timeRow, styles.heading]}>
          <AppText variant="heading" weight="bold" accessibilityRole="header" style={styles.flex}>
            {t('book.time')}
          </AppText>
          <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
          <AppText variant="body" color={colors.muted}>
            {t('book.selected')}
          </AppText>
          <View style={[styles.legendDot, styles.legendGap, { backgroundColor: colors.line }]} />
          <AppText variant="body" color={colors.muted}>
            {t('book.booked')}
          </AppText>
        </View>

        {!anyFree ? (
          <AppText variant="body" color={colors.muted} style={styles.noSlots}>
            {t('book.noSlots', { unit: unitTitle.toLocaleLowerCase() })}
          </AppText>
        ) : null}

        {PARTS.map((part) => {
          const partHours = hours.filter((h) => dayPart(h) === part);
          if (partHours.length === 0) return null;
          return (
            <View key={part}>
              <AppText variant="body" weight="semibold" color={colors.muted} style={styles.partTitle}>
                {t(`search.${part}`)}
              </AppText>
              <View style={styles.grid}>
                {partHours.map((h) => {
                  const state = slotState(venue, sport.code, court, date, h, now);
                  const selected = !!selection && h >= selection.start && h < selection.start + selection.hours;
                  return (
                    <SlotCell
                      key={h}
                      width={cellWidth}
                      label={slotRange(h)}
                      state={state}
                      selected={selected}
                      sub={
                        state === 'past'
                          ? t('book.over')
                          : state === 'booked'
                            ? t('book.booked')
                            : selected
                              ? t('book.selected')
                              : `₹${slotPrice(sport, date.getDay() || 7, h)}`
                      }
                      onPress={() => toggle(h)}
                    />
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <View style={styles.bottomBar}>
        <View style={styles.flex}>
          {selection ? (
            <>
              <AppText variant="sheetTitle">{formatRupees(total)}</AppText>
              <AppText variant="body" color={colors.muted} numberOfLines={1}>
                {t('book.summary', { count: selection.hours, range: slotRange(selection.start, selection.hours) })}
              </AppText>
            </>
          ) : (
            <AppText variant="body" color={colors.muted}>
              {t('book.pickSlot')}
            </AppText>
          )}
        </View>
        <Button label={t('common.continue')} onPress={onContinue} disabled={!selection} style={styles.cta} />
      </View>
    </SafeAreaView>
  );
}

function SlotCell({
  width,
  label,
  sub,
  state,
  selected,
  onPress,
}: {
  width: number;
  label: string;
  sub: string;
  state: 'free' | 'booked' | 'past';
  selected: boolean;
  onPress: () => void;
}) {
  const free = state === 'free';
  const fg = selected ? colors.white : free ? colors.ink : colors.muted2;
  return (
    <Pressable
      onPress={onPress}
      disabled={!free}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: !free }}
      accessibilityLabel={`${label}, ${sub}`}
      style={({ pressed }) => [
        styles.cell,
        { width },
        !free && styles.cellOff,
        selected && styles.cellOn,
        pressed && free && !selected && styles.cellPressed,
      ]}
    >
      <AppText
        variant="bodyLg"
        weight="bold"
        color={fg}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        style={!free && styles.strike}
      >
        {label}
      </AppText>
      <AppText variant="caption" color={selected ? colors.white : free ? colors.muted : colors.muted2}>
        {sub}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: gutter, paddingTop: 18, paddingBottom: 24 },
  heading: { marginTop: 22 },
  bleed: { marginHorizontal: -gutter, marginTop: 12 },
  dates: { paddingHorizontal: gutter, gap: 10 },
  date: {
    width: 62,
    height: 78,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.white,
  },
  dateOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  segment: { flexDirection: 'row', marginTop: 12, padding: 4, borderRadius: radius.md, backgroundColor: colors.bg2 },
  segmentItem: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  segmentOn: {
    backgroundColor: colors.white,
    shadowColor: colors.ink,
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendGap: { marginLeft: 8 },
  noSlots: { marginTop: 12 },
  partTitle: { marginTop: 16, marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: CELL_GAP },
  cell: {
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line2,
    backgroundColor: colors.white,
  },
  cellOff: { backgroundColor: colors.bg2, borderColor: colors.bg2 },
  cellOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  cellPressed: { backgroundColor: colors.primary50 },
  strike: { textDecorationLine: 'line-through' },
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
  cta: { flex: 1 },
});
