import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { SearchField } from '@/components/SearchField';
import { Button } from '@/components/Button';
import { type AdminVenue, useAreas, useVenues } from '@/features/admin/api';
import { AdminPage, adminStyles, Badge, Loading } from '@/features/admin/ui';
import { getVenue, type ImageSource } from '@/features/venues/catalog';
import { colors, radius } from '@/theme/tokens';

const SAMPLE_COVER: ImageSource = require('../../../assets/images/sports/badminton-hall.jpg');

/** One venue as a photo card: uploaded cover if any, else the bundled one. */
function VenueCard({ v, ta }: { v: AdminVenue; ta: boolean }) {
  const { t } = useTranslation();
  const uploaded = v.photo_urls?.[0];
  const image: ImageSource = uploaded ? { uri: uploaded } : (getVenue(v.id)?.cover ?? SAMPLE_COVER);
  const name = ta ? v.name_ta : v.name_en;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/admin/venue/[id]', params: { id: v.id } })}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={[styles.card, v.status !== 'active' && styles.off]}
    >
      <View style={styles.photo}>
        <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="venueShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0.2" stopColor={colors.ink} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.ink} stopOpacity={0.85} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#venueShade)" />
          </Svg>
        </View>
        {v.status !== 'active' ? (
          <View style={styles.badge}>
            <Badge tone="plain" label={t(`admin.status_${v.status}`)} />
          </View>
        ) : null}
        <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={2} style={styles.title}>
          {name}
        </AppText>
      </View>
      <View style={styles.body}>
        <AppText variant="body" color={colors.muted}>
          {t('admin.sportCount', { count: v.venue_sports.length })} · {t('admin.unitCount', { count: v.venue_sports.reduce((n, s) => n + s.courts.length, 0) })}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' },
  off: { opacity: 0.75 },
  photo: { height: 120, justifyContent: 'flex-end' },
  badge: { position: 'absolute', top: 10, right: 10 },
  title: { paddingHorizontal: 14, paddingBottom: 10 },
  body: { paddingHorizontal: 14, paddingVertical: 12 },
});

/** Screen 40 — Locations & venues. */
export default function Venues() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const venues = useVenues();
  const areas = useAreas();
  const [text, setText] = useState('');
  const needle = text.trim().toLowerCase();
  // Always show the current state, as a player's phone would get it.
  const refetch = venues.refetch;
  useFocusEffect(useCallback(() => void refetch(), [refetch]));
  return (
    <AdminPage title={t('admin.venues')} footer={<Button label={t('admin.addVenue')} onPress={() => router.push('/admin/venue/new')} />}>
      <SearchField value={text} onChangeText={setText} placeholder={t('admin.searchVenues')} clearLabel={t('common.close')} autoCorrect={false} />
      {!venues.data || !areas.data ? (
        <Loading error={venues.error ?? areas.error} retry={() => void Promise.all([venues.refetch(), areas.refetch()])} />
      ) : (
        areas.data.map((area) => {
          const wards = new Set(area.wards.map((w) => w.id));
          const list = venues.data.filter((v) => wards.has(v.ward_id) && (!needle || `${v.name_en} ${v.name_ta} ${v.address_en}`.toLowerCase().includes(needle)));
          if (needle && list.length === 0) return null;
          return (
            <View key={area.id} style={{ gap: 10 }}>
              <View style={adminStyles.row}>
                <Feather name="map-pin" size={18} color={colors.ink} />
                <AppText variant="bodyLg" weight="bold">
                  {ta ? area.name_ta : area.name_en}
                </AppText>
                <AppText variant="body" color={colors.muted} style={adminStyles.flex}>
                  · {t('admin.venueCount', { count: list.length })}
                </AppText>
              </View>
              {list.map((v) => (
                <VenueCard key={v.id} v={v} ta={ta} />
              ))}
            </View>
          );
        })
      )}
    </AdminPage>
  );
}
