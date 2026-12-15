import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { useAdminBookings, useAreas, useVenues } from '@/features/admin/api';
import { change, overview, type Period } from '@/features/admin/stats';
import { adminStyles, Loading, Segmented } from '@/features/admin/ui';
import { formatRupees } from '@/features/booking/pricing';
import { colors, gutter, radius } from '@/theme/tokens';

/** Screen 38 — Admin overview. */
export default function Overview() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const [period, setPeriod] = useState<Period>('week');
  const [area, setArea] = useState<string | null>(null);
  const venues = useVenues();
  const areas = useAreas();
  const bookings = useAdminBookings();
  const refetch = bookings.refetch;
  const refetchVenues = venues.refetch;
  useFocusEffect(
    useCallback(() => {
      void refetch();
      void refetchVenues();
    }, [refetch, refetchVenues]),
  );

  const wards = new Set(areas.data?.find((a) => a.id === area)?.wards.map((w) => w.id));
  const shown = (venues.data ?? []).filter((v) => !area || wards.has(v.ward_id));
  const ids = new Set(shown.map((v) => v.id));
  const courtHours = shown
    .filter((v) => v.status === 'active')
    .reduce((sum, v) => sum + (parseInt(v.closes_at, 10) - parseInt(v.opens_at, 10)) * v.venue_sports.flatMap((s) => s.courts).filter((c) => c.status === 'active').length, 0);
  const stats = overview((bookings.data ?? []).filter((b) => ids.has(b.venue_id)), period, new Date(), courtHours);

  const cards = (['revenue', 'bookings', 'occupancy', 'refunds'] as const).map((key) => {
    const value = stats.current[key];
    return {
      key,
      text: key === 'occupancy' ? `${value}%` : key === 'bookings' ? String(value) : formatRupees(value),
      delta: change(value, stats.previous[key]),
    };
  });

  const tiles = [
    { label: t('admin.venues'), icon: 'office-building-outline', onPress: () => router.push('/admin/venues') },
    { label: t('admin.pricing'), icon: 'currency-inr', onPress: () => router.push('/admin/pricing') },
    { label: t('admin.rules'), icon: 'tune-variant', onPress: () => router.push('/admin/rules') },
    { label: t('admin.holidays'), icon: 'calendar-remove-outline', onPress: () => router.push('/admin/holidays') },
    { label: t('admin.coupons'), icon: 'tag-outline', onPress: () => router.push('/admin/coupons') },
    { label: t('admin.events'), icon: 'trophy-outline', onPress: () => router.push('/admin/events') },
  ] as const;

  const attention = shown.flatMap((v) => {
    const name = ta ? v.name_ta : v.name_en;
    const open = () => router.push({ pathname: '/admin/venue/[id]', params: { id: v.id } });
    return [
      ...v.venue_sports.flatMap((s) =>
        s.courts
          .filter((c) => c.status === 'maintenance')
          .map((c) => ({ id: `c${c.id}`, title: t('admin.underMaintenance', { unit: `${t(`sports.${s.sport_code}`)} ${c.number}` }), sub: name, open })),
      ),
      ...(v.status === 'active' && !v.map_url ? [{ id: `m${v.id}`, title: t('admin.noMapLink', { name }), sub: t('admin.noMapLinkHint'), open }] : []),
      ...(v.status === 'draft' ? [{ id: v.id, title: t('admin.isDraft', { name }), sub: t('admin.draftHint'), open }] : []),
    ];
  });

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View>
          <View style={styles.tag}>
            <AppText variant="caption" weight="bold" color={colors.white}>
              {t('admin.badge')}
            </AppText>
          </View>
          <AppText variant="sheetTitle" accessibilityRole="header">
            {t('admin.overview')}
          </AppText>
        </View>
        <View style={adminStyles.wrap}>
          <Chip label={t('admin.allLocations')} selected={!area} onPress={() => setArea(null)} />
          {areas.data?.map((a) => <Chip key={a.id} label={ta ? a.name_ta : a.name_en} selected={area === a.id} onPress={() => setArea(a.id)} />)}
        </View>
        <Segmented
          value={period}
          onChange={setPeriod}
          options={(['today', 'week', 'month'] as const).map((key) => ({ key, label: t(`admin.period_${key}`) }))}
        />
        {bookings.data && venues.data ? (
          <View style={styles.grid}>
            {cards.map((c) => (
              <View key={c.key} style={[adminStyles.card, styles.half]}>
                <AppText variant="body" color={colors.muted}>
                  {t(`admin.stat_${c.key}`)}
                </AppText>
                <AppText variant="sheetTitle" numberOfLines={1} adjustsFontSizeToFit>
                  {c.text}
                </AppText>
                <AppText variant="caption" weight="semibold" color={c.delta === null ? colors.muted2 : c.delta >= 0 ? colors.success : colors.error}>
                  {c.delta === null ? t('admin.noCompare') : t(`admin.vs_${period}`, { pct: `${c.delta >= 0 ? '+' : ''}${c.delta}%` })}
                </AppText>
              </View>
            ))}
          </View>
        ) : (
          <Loading error={bookings.error ?? venues.error} retry={() => void Promise.all([bookings.refetch(), venues.refetch()])} />
        )}

        <AppText variant="heading" weight="bold">
          {t('admin.manage')}
        </AppText>
        <View style={styles.grid}>
          {tiles.map((tile) => (
            <Pressable key={tile.label} onPress={tile.onPress} accessibilityRole="button" style={[adminStyles.card, styles.third]}>
              <View style={styles.tileIcon}>
                <MaterialCommunityIcons name={tile.icon} size={24} color={colors.primary} />
              </View>
              <AppText variant="body" weight="semibold" align="center">
                {tile.label}
              </AppText>
            </Pressable>
          ))}
        </View>

        {attention.length > 0 ? (
          <>
            <AppText variant="heading" weight="bold">
              {t('admin.attention')}
            </AppText>
            {attention.map((a) => (
              <Pressable key={a.id} onPress={a.open} accessibilityRole="button" style={[adminStyles.card, adminStyles.row]}>
                <Feather name="alert-triangle" size={20} color={colors.warning} />
                <View style={adminStyles.flex}>
                  <AppText variant="bodyLg" weight="semibold">
                    {a.title}
                  </AppText>
                  <AppText variant="body" color={colors.muted}>
                    {a.sub}
                  </AppText>
                </View>
                <Feather name="chevron-right" size={20} color={colors.muted2} />
              </Pressable>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg3 },
  content: { padding: gutter, gap: 12 },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.ink, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  half: { width: '48%', flexGrow: 1, gap: 4 },
  third: { width: '30%', flexGrow: 1, alignItems: 'center', paddingHorizontal: 6 },
  tileIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary50 },
});
