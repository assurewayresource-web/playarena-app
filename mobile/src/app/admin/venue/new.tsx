import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useAreas, useVenues, type AdminVenue } from '@/features/admin/api';
import { AdminPage, adminStyles, Label, Loading, showFailure } from '@/features/admin/ui';
import { formatHour } from '@/lib/format';
import { colors } from '@/theme/tokens';

const AMENITIES = ['parking', 'cctv', 'changingRoom', 'powerBackup', 'drinkingWater', 'washroom'] as const;

/** Screen 41 — Add venue: basic details. Sports and courts are added next, on the venue's own page. With `id` it edits that venue. */
export default function AddVenue() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const venues = useVenues();
  const existing = id ? venues.data?.find((v) => v.id === id) : undefined;
  if (id && !existing)
    return (
      <AdminPage title="">
        <Loading error={venues.error} retry={() => void venues.refetch()} />
      </AdminPage>
    );
  return <VenueForm existing={existing} />;
}

function VenueForm({ existing }: { existing?: AdminVenue }) {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const areas = useAreas();
  const { addVenue, updateVenue, addLocation } = useAdminWrites();
  const [newArea, setNewArea] = useState(false);
  const [areaName, setAreaName] = useState('');
  const [areaWard, setAreaWard] = useState('');
  const [areaBusy, setAreaBusy] = useState(false);
  // One name field, in the language the admin uses. The other language keeps its text on edit and gets a copy on a new venue.
  const [name, setName] = useState((ta ? existing?.name_ta : existing?.name_en) ?? '');
  const names = () => ({
    name: ta ? (existing?.name_en ?? name.trim()) : name.trim(),
    nameTa: ta ? name.trim() : existing && existing.name_ta !== existing.name_en ? existing.name_ta : name.trim(),
  });
  const [wardId, setWardId] = useState<string | null>(existing?.ward_id ?? null);
  const [address, setAddress] = useState(existing?.address_en ?? '');
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(existing?.lat != null && existing.lng != null ? { lat: existing.lat, lng: existing.lng } : null);
  const [opens, setOpens] = useState(existing ? parseInt(existing.opens_at, 10) : 9);
  const [closes, setCloses] = useState(existing ? parseInt(existing.closes_at, 10) : 22);
  const [mapUrl, setMapUrl] = useState(existing?.map_url ?? '');
  const [amenities, setAmenities] = useState<string[]>(existing?.amenities ?? []);
  const [busy, setBusy] = useState<'draft' | 'next' | null>(null);
  const link = mapUrl.trim();
  const linkOk = link === '' || /^https:\/\/\S+$/.test(link);
  const valid = name.trim().length > 2 && !!wardId && address.trim().length > 5 && linkOk;

  const locate = async () => {
    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!granted) return Alert.alert(t('admin.noLocation'));
    try {
      const { coords } = await Location.getCurrentPositionAsync({});
      setPin({ lat: coords.latitude, lng: coords.longitude });
    } catch {
      Alert.alert(t('admin.noLocation'));
    }
  };

  const saveEdit = () => {
    setBusy('next');
    updateVenue(existing!.id, {
      ...names(),
      wardId: wardId!,
      address: address.trim(),
      lat: pin?.lat ?? null,
      lng: pin?.lng ?? null,
      mapUrl: link || null,
      amenities,
      opens,
      closes,
    }).then(
      () => router.back(),
      (e: unknown) => {
        setBusy(null);
        showFailure(t('admin.saveFailed'))(e);
      },
    );
  };

  const save = (next: boolean) => {
    setBusy(next ? 'next' : 'draft');
    // A venue starts hidden from players; it is published from its page once it has courts.
    addVenue({
      ...names(),
      wardId: wardId!,
      address: address.trim(),
      lat: pin?.lat ?? null,
      lng: pin?.lng ?? null,
      mapUrl: link || null,
      amenities,
      opens,
      closes,
      publish: false,
    }).then(
      (id) => (next ? router.replace({ pathname: '/admin/venue/[id]', params: { id } }) : router.back()),
      (e: unknown) => {
        setBusy(null);
        showFailure(t('admin.saveFailed'))(e);
      },
    );
  };

  const hours = (label: string, value: number, set: (n: number) => void, min: number, max: number) => (
    <View style={[adminStyles.flex, { gap: 8 }]}>
      <Label>{label}</Label>
      <View style={[adminStyles.card, adminStyles.row]}>
        <Chip role="button" label="−" onPress={() => set(Math.max(min, value - 1))} />
        <AppText variant="bodyLg" weight="semibold" align="center" numberOfLines={1} adjustsFontSizeToFit style={adminStyles.flex}>
          {formatHour(value)}
        </AppText>
        <Chip role="button" label="+" onPress={() => set(Math.min(max, value + 1))} />
      </View>
    </View>
  );

  return (
    <AdminPage
      title={t(existing ? 'admin.editVenue' : 'admin.addVenue')}
      subtitle={t('admin.basicDetails')}
      footer={
        existing ? (
          <Button label={t('admin.saveChanges')} onPress={saveEdit} disabled={!valid || !!busy} loading={busy === 'next'} />
        ) : (
          <View style={adminStyles.row}>
            <Button variant="outline" label={t('admin.saveDraft')} onPress={() => save(false)} disabled={!valid || !!busy} loading={busy === 'draft'} style={adminStyles.flex} />
            <Button label={t('admin.next')} onPress={() => save(true)} disabled={!valid || !!busy} loading={busy === 'next'} style={adminStyles.flex} />
          </View>
        )
      }
    >
      <TextField label={t('admin.venueName')} value={name} onChangeText={setName} maxLength={80} />
      <Label>{t('admin.location')}</Label>
      <View style={adminStyles.wrap}>
        {areas.data?.flatMap((a) =>
          a.wards.map((w) => (
            <Chip key={w.id} label={`${ta ? a.name_ta : a.name_en} · ${t('admin.ward', { number: w.number })}`} selected={wardId === w.id} onPress={() => setWardId(w.id)} />
          )),
        )}
        <Chip role="button" label={`+ ${t('admin.newArea')}`} selected={newArea} onPress={() => setNewArea(!newArea)} />
      </View>
      {newArea ? (
        <View style={adminStyles.card}>
          <TextField label={t('admin.locationName')} value={areaName} onChangeText={setAreaName} maxLength={60} />
          <TextField label={t('admin.wardNumber')} value={areaWard} onChangeText={(v) => setAreaWard(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
          <AppText variant="body" color={colors.muted}>
            {t('admin.locationNote')}
          </AppText>
          <Button
            label={t('admin.saveLocation')}
            disabled={areaName.trim().length < 2 || !Number(areaWard)}
            loading={areaBusy}
            onPress={() => {
              setAreaBusy(true);
              addLocation(areaName.trim(), '', Number(areaWard))
                .then((id) => {
                  setWardId(id);
                  setNewArea(false);
                  setAreaName('');
                  setAreaWard('');
                }, showFailure(t('admin.saveFailed')))
                .finally(() => setAreaBusy(false));
            }}
          />
        </View>
      ) : null}
      <TextField label={t('admin.address')} value={address} onChangeText={setAddress} maxLength={200} />
      <TextField
        label={t('admin.mapLink')}
        value={mapUrl}
        onChangeText={setMapUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={500}
        hint={linkOk ? t('admin.mapLinkHint') : t('admin.mapLinkBad')}
      />
      <Button
        variant="outline"
        label={
          pin
            ? t('admin.pinSet', {
                lat: pin.lat.toFixed(4),
                lng: pin.lng.toFixed(4),
              })
            : t('admin.useLocation')
        }
        onPress={() => void locate()}
      />
      <Label>{t('admin.amenities')}</Label>
      <View style={adminStyles.wrap}>
        {AMENITIES.map((a) => (
          <Chip key={a} role="button" label={t(`venueDetail.amenities.${a}`)} selected={amenities.includes(a)} onPress={() => setAmenities(amenities.includes(a) ? amenities.filter((x) => x !== a) : [...amenities, a])} />
        ))}
      </View>
      <View style={adminStyles.row}>
        {hours(t('admin.opens'), opens, setOpens, 5, closes - 1)}
        {hours(t('admin.closes'), closes, setCloses, opens + 1, 23)}
      </View>
      <AppText variant="body" color={colors.muted}>
        {t('admin.slotNote')}
      </AppText>
    </AdminPage>
  );
}
