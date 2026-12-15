import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useAreas, useVenues } from '@/features/admin/api';
import { pickPhoto, uploadPhoto, type Picked } from '@/features/admin/media';
import { AdminPage, adminStyles, Label, Stepper, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { colors, radius } from '@/theme/tokens';

const SPORTS = ['badminton', 'table_tennis', 'chess', 'boxing'] as const;
const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n));
};

/** Add a tournament or event; it shows on players' Home straight away. */
export default function NewEvent() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const areas = useAreas();
  const venues = useVenues();
  const { addEvent } = useAdminWrites();
  const today = dateKey(new Date());
  const [title, setTitle] = useState('');
  const [titleTa, setTitleTa] = useState('');
  const [about, setAbout] = useState('');
  const [aboutTa, setAboutTa] = useState('');
  const [date, setDate] = useState(addDays(today, 7));
  const [hour, setHour] = useState(9);
  const [area, setArea] = useState<string | undefined>();
  const [venueId, setVenueId] = useState<string | null>(null);
  const [sport, setSport] = useState<(typeof SPORTS)[number] | null>(null);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [busy, setBusy] = useState(false);

  const location = area ?? areas.data?.[0]?.id;
  const wards = areas.data?.find((a) => a.id === location)?.wards.map((w) => w.id) ?? [];
  const here = venues.data?.filter((v) => wards.includes(v.ward_id)) ?? [];
  const day = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const valid = title.trim().length > 0 && !!location;

  const save = async () => {
    if (!location) return;
    setBusy(true);
    try {
      const imageUrl = photo ? await uploadPhoto('events', photo) : null;
      await addEvent({
        location_id: location,
        venue_id: venueId,
        sport_code: sport,
        title_en: title.trim(),
        title_ta: titleTa.trim() || null,
        description_en: about.trim() || null,
        description_ta: aboutTa.trim() || null,
        starts_on: date,
        ends_on: null,
        start_hour: hour,
        image_url: imageUrl,
        status: 'published',
      });
      router.back();
    } catch (e) {
      setBusy(false);
      showFailure(t('admin.saveFailed'))(e);
    }
  };

  return (
    <AdminPage title={t('admin.eventNew')} footer={<Button label={t('admin.saveEvent')} onPress={() => void save()} disabled={!valid} loading={busy} />}>
      <Label>{t('admin.eventPhoto')}</Label>
      <Pressable
        onPress={() => void pickPhoto().then((p) => p && setPhoto(p)).catch(showFailure(t('admin.uploadFailed')))}
        accessibilityRole="button"
        accessibilityLabel={t(photo ? 'admin.changePhoto' : 'admin.addPhoto')}
        style={[styles.photo, !photo && styles.empty]}
      >
        {photo ? (
          <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <>
            <Feather name="image" size={28} color={colors.primary} />
            <AppText variant="body" weight="bold" color={colors.primary}>
              {t('admin.addPhoto')}
            </AppText>
          </>
        )}
      </Pressable>
      <TextField label={t('admin.eventTitle')} value={title} onChangeText={setTitle} maxLength={80} />
      <TextField label={t('admin.eventTitleTa')} value={titleTa} onChangeText={setTitleTa} maxLength={80} />
      <TextField label={t('admin.eventAbout')} value={about} onChangeText={setAbout} maxLength={600} multiline />
      <TextField label={t('admin.eventAboutTa')} value={aboutTa} onChangeText={setAboutTa} maxLength={600} multiline />
      <View style={adminStyles.row}>
        <Stepper label={t('admin.eventDate')} value={day(date)} onMinus={date > today ? () => setDate(addDays(date, -1)) : undefined} onPlus={() => setDate(addDays(date, 1))} />
        <Stepper label={t('admin.eventHour')} value={`${hour}:00`} onMinus={hour > 5 ? () => setHour(hour - 1) : undefined} onPlus={hour < 22 ? () => setHour(hour + 1) : undefined} />
      </View>
      {(areas.data?.length ?? 0) > 1 ? (
        <>
          <Label>{t('admin.locations')}</Label>
          <View style={adminStyles.wrap}>
            {areas.data?.map((a) => (
              <Chip key={a.id} role="button" label={ta ? a.name_ta : a.name_en} selected={a.id === location} onPress={() => { setArea(a.id); setVenueId(null); }} />
            ))}
          </View>
        </>
      ) : null}
      <Label>{t('admin.eventVenue')}</Label>
      <View style={adminStyles.wrap}>
        <Chip role="button" label={t('admin.eventNoVenue')} selected={venueId === null} onPress={() => setVenueId(null)} />
        {here.map((v) => (
          <Chip key={v.id} role="button" label={ta ? v.name_ta : v.name_en} selected={venueId === v.id} onPress={() => setVenueId(v.id)} />
        ))}
      </View>
      <Label>{t('admin.eventSport')}</Label>
      <View style={adminStyles.wrap}>
        <Chip role="button" label={t('admin.allSports')} selected={sport === null} onPress={() => setSport(null)} />
        {SPORTS.map((s) => (
          <Chip key={s} role="button" label={t(`sports.${s}`)} selected={sport === s} onPress={() => setSport(s)} />
        ))}
      </View>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  photo: { height: 160, borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.line },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.primary50 },
});
