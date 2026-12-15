import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { SearchField } from '@/components/SearchField';
import { Button } from '@/components/Button';
import { useEvents } from '@/features/admin/api';
import { AdminPage, Badge, Loading } from '@/features/admin/ui';
import { getVenue, type ImageSource } from '@/features/venues/catalog';
import { dateKey } from '@/features/venues/availability';
import { colors, radius } from '@/theme/tokens';

const SAMPLE_COVER: ImageSource = require('../../../assets/images/sports/badminton-hall.jpg');

/** Tournaments and events players see on Home. */
export default function Events() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const events = useEvents();
  const [text, setText] = useState('');
  const needle = text.trim().toLowerCase();
  const today = dateKey(new Date());
  const day = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <AdminPage title={t('admin.events')} footer={<Button label={t('admin.addEvent')} onPress={() => router.push('/admin/event-new')} />}>
      <SearchField value={text} onChangeText={setText} placeholder={t('admin.searchEvents')} clearLabel={t('common.close')} autoCorrect={false} />
      {!events.data ? (
        <Loading error={events.error} retry={() => void events.refetch()} />
      ) : events.data.length === 0 ? (
        <AppText variant="body" color={colors.muted} style={styles.none}>
          {t('admin.eventsNone')}
        </AppText>
      ) : (
        (needle ? events.data.filter((e) => `${e.title_en} ${e.title_ta ?? ''} ${e.venue_id ? (getVenue(e.venue_id)?.nameEn ?? '') : ''}`.toLowerCase().includes(needle)) : events.data).map((e) => {
          const name = ta && e.title_ta ? e.title_ta : e.title_en;
          // Same photo choice as the player's phone: own photo, else the venue's photo for that sport, else its cover.
          const venue = e.venue_id ? getVenue(e.venue_id) : undefined;
          const image: ImageSource = e.image_url ? { uri: e.image_url } : ((e.sport_code && venue?.photos[e.sport_code]) || venue?.cover || SAMPLE_COVER);
          const over = (e.ends_on ?? e.starts_on) < today;
          return (
            <Pressable key={e.id} onPress={() => router.push({ pathname: '/admin/event-new', params: { id: e.id } })} accessibilityRole="button" accessibilityLabel={name} style={[styles.card, e.status !== 'published' && styles.off]}>
              <View style={styles.photoBox}>
                <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" />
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
                <View style={styles.badges}>
                  {e.status !== 'published' ? <Badge tone="plain" label={t('admin.eventHidden')} /> : null}
                  {over ? <Badge tone="plain" label={t('admin.eventPast')} /> : null}
                </View>
                <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={2} style={styles.title}>
                  {name}
                </AppText>
              </View>
              <View style={styles.body}>
                <AppText variant="body" color={colors.muted}>
                  {day(e.starts_on)}
                  {e.start_hour !== null ? ` · ${e.start_hour}:00` : ''}
                </AppText>
              </View>
            </Pressable>
          );
        })
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: 'hidden' },
  off: { opacity: 0.75 },
  photoBox: { height: 120, justifyContent: 'flex-end' },
  badges: { position: 'absolute', top: 10, right: 10, flexDirection: 'row', gap: 6 },
  title: { paddingHorizontal: 14, paddingBottom: 10 },
  body: { paddingHorizontal: 14, paddingVertical: 12 },
  none: { textAlign: 'center', paddingVertical: 32 },
});
