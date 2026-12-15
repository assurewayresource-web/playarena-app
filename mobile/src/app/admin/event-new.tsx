import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useAreas, useEvents, useVenues, type AdminEvent } from '@/features/admin/api';
import { deletePhoto, pickPhoto, uploadPhoto, type Picked } from '@/features/admin/media';
import { DateField } from '@/features/admin/DateField';
import { AdminPage, adminStyles, Label, Loading, OptionGrid, Stepper, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { colors, radius } from '@/theme/tokens';

const SPORTS = ['badminton', 'table_tennis', 'chess', 'boxing'] as const;
const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n));
};

/** Add a tournament or event; it shows on players' Home straight away. With `id` it edits that event. */
export default function NewEvent() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const events = useEvents();
  const existing = id ? events.data?.find((e) => e.id === id) : undefined;
  if (id && !existing) {
    return (
      <AdminPage title="">
        <Loading error={events.error} retry={() => void events.refetch()} />
      </AdminPage>
    );
  }
  return <EventForm existing={existing} />;
}

function EventForm({ existing }: { existing?: AdminEvent }) {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const areas = useAreas();
  const venues = useVenues();
  const { addEvent, updateEvent, removeEvent } = useAdminWrites();
  const today = dateKey(new Date());
  // Single fields in the admin's language; the other language keeps its text (players see the English one when Tamil is empty).
  const [title, setTitle] = useState((ta ? (existing?.title_ta ?? existing?.title_en) : existing?.title_en) ?? '');
  const [about, setAbout] = useState((ta ? (existing?.description_ta ?? existing?.description_en) : existing?.description_en) ?? '');
  const [date, setDate] = useState(existing?.starts_on ?? addDays(today, 7));
  const [hour, setHour] = useState(existing?.start_hour ?? 9);
  const [area, setArea] = useState<string | undefined>(existing?.location_id);
  const [venueId, setVenueId] = useState<string | null>(existing?.venue_id ?? null);
  const [venueText, setVenueText] = useState(existing?.venue_name ?? '');
  const [sport, setSport] = useState<(typeof SPORTS)[number] | null>((existing?.sport_code as (typeof SPORTS)[number] | null | undefined) ?? null);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [published, setPublished] = useState(existing?.status !== 'draft');
  const [busy, setBusy] = useState(false);

  const location = area ?? areas.data?.[0]?.id;
  const wards = areas.data?.find((a) => a.id === location)?.wards.map((w) => w.id) ?? [];
  const here = venues.data?.filter((v) => wards.includes(v.ward_id)) ?? [];
  const valid = title.trim().length > 0 && !!location;

  const save = async () => {
    if (!location) return;
    setBusy(true);
    try {
      const imageUrl = photo ? await uploadPhoto('events', photo) : (existing?.image_url ?? null);
      const fields = {
        location_id: location,
        venue_id: venueId,
        // Only sent when used, so saving still works before database script 0015 is run.
        ...(venueId === null && venueText.trim() ? { venue_name: venueText.trim() } : existing?.venue_name ? { venue_name: null } : {}),
        sport_code: sport,
        title_en: ta ? (existing?.title_en ?? title.trim()) : title.trim(),
        title_ta: ta ? title.trim() : (existing?.title_ta ?? null),
        description_en: ta ? (existing?.description_en ?? (about.trim() || null)) : about.trim() || null,
        description_ta: ta ? about.trim() || null : (existing?.description_ta ?? null),
        starts_on: date,
        ends_on: null,
        start_hour: hour,
        image_url: imageUrl,
      };
      if (existing) {
        await updateEvent(existing.id, { ...fields, ...(existing.status === 'cancelled' ? {} : { status: published ? 'published' : 'draft' }) });
        if (photo && existing.image_url) await deletePhoto(existing.image_url);
      } else {
        await addEvent({ ...fields, status: 'published' });
      }
      router.back();
    } catch (e) {
      setBusy(false);
      showFailure(t('admin.saveFailed'))(e);
    }
  };

  return (
    <AdminPage title={t(existing ? 'admin.eventEdit' : 'admin.eventNew')} footer={<Button label={t(existing ? 'admin.saveChanges' : 'admin.saveEvent')} onPress={() => void save()} disabled={!valid} loading={busy} />}>
      <Label>{t('admin.eventPhoto')}</Label>
      <Pressable
        onPress={() => void pickPhoto().then((p) => p && setPhoto(p)).catch(showFailure(t('admin.uploadFailed')))}
        accessibilityRole="button"
        accessibilityLabel={t(photo ? 'admin.changePhoto' : 'admin.addPhoto')}
        style={[styles.photo, !photo && styles.empty]}
      >
        {photo || existing?.image_url ? (
          <Image source={{ uri: photo ? photo.uri : existing!.image_url! }} style={StyleSheet.absoluteFill} contentFit="cover" />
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
      <TextField label={t('admin.eventAbout')} value={about} onChangeText={setAbout} maxLength={600} multiline />
      <View style={adminStyles.row}>
        <DateField label={t('admin.eventDate')} value={date} onChange={setDate} min={existing && existing.starts_on < today ? existing.starts_on : today} />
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
      <OptionGrid options={[{ key: '', label: t('admin.eventNoVenue') }, ...here.map((v) => ({ key: v.id, label: ta ? v.name_ta : v.name_en }))]} value={venueId ?? ''} onChange={(k) => { setVenueId(k || null); if (k) setVenueText(''); }} />
      <TextField label={t('admin.eventVenueOther')} value={venueText} onChangeText={(v) => { setVenueText(v); if (v) setVenueId(null); }} maxLength={80} />
      <Label>{t('admin.eventSport')}</Label>
      <View style={adminStyles.wrap}>
        <Chip role="button" label={t('admin.allSports')} selected={sport === null} onPress={() => setSport(null)} />
        {SPORTS.map((s) => (
          <Chip key={s} role="button" label={t(`sports.${s}`)} selected={sport === s} onPress={() => setSport(s)} />
        ))}
      </View>
      {existing && existing.status !== 'cancelled' ? (
        <View style={adminStyles.row}>
          <View style={adminStyles.flex}>
            <AppText variant="bodyLg" weight="bold">
              {t('admin.eventPublished')}
            </AppText>
            {published ? null : (
              <AppText variant="body" color={colors.muted}>
                {t('admin.eventHidden')}
              </AppText>
            )}
          </View>
          <Switch value={published} onValueChange={setPublished} accessibilityLabel={t('admin.eventPublished')} trackColor={{ false: colors.line2, true: colors.primary }} thumbColor={colors.white} />
        </View>
      ) : null}
      {existing ? (
        <Button
          variant="outline"
          label={t('admin.deleteEvent')}
          onPress={() =>
            Alert.alert(t('admin.removeEventTitle'), t('admin.removeEventBody'), [
              { text: t('common.close'), style: 'cancel' },
              {
                text: t('admin.delete'),
                style: 'destructive',
                onPress: () => void removeEvent(existing.id).then(() => (existing.image_url ? deletePhoto(existing.image_url) : undefined)).then(() => router.back(), showFailure(t('admin.saveFailed'))),
              },
            ])
          }
        />
      ) : null}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  photo: { height: 160, borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.line },
  empty: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.primary50 },
});
