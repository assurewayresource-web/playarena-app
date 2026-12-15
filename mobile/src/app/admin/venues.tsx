import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useAreas, useVenues } from '@/features/admin/api';
import { AdminPage, adminStyles, Badge, Loading, showFailure } from '@/features/admin/ui';
import { colors } from '@/theme/tokens';

/** Screen 40 — Locations & venues. */
export default function Venues() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const venues = useVenues();
  const areas = useAreas();
  // Always show the current state, as a player's phone would get it.
  const refetch = venues.refetch;
  useFocusEffect(useCallback(() => void refetch(), [refetch]));
  const { addLocation } = useAdminWrites();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [nameTa, setNameTa] = useState('');
  const [ward, setWard] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = name.trim().length > 1 && Number(ward) > 0;

  const save = () => {
    setBusy(true);
    addLocation(name.trim(), nameTa.trim(), Number(ward))
      .then(() => {
        setAdding(false);
        setName('');
        setNameTa('');
        setWard('');
      }, showFailure(t('admin.saveFailed')))
      .finally(() => setBusy(false));
  };

  return (
    <AdminPage title={t('admin.locationsVenues')} footer={<Button label={t('admin.addVenue')} onPress={() => router.push('/admin/venue/new')} />}>
      {!venues.data || !areas.data ? (
        <Loading error={venues.error ?? areas.error} retry={() => void Promise.all([venues.refetch(), areas.refetch()])} />
      ) : (
        areas.data.map((area) => {
          const wards = new Set(area.wards.map((w) => w.id));
          const list = venues.data.filter((v) => wards.has(v.ward_id));
          return (
            <View key={area.id} style={{ gap: 10 }}>
              <View style={adminStyles.row}>
                <Feather name="map-pin" size={18} color={colors.ink} />
                <AppText variant="bodyLg" weight="bold">
                  {ta ? area.name_ta : area.name_en}
                </AppText>
                <AppText variant="body" color={colors.muted}>
                  · {t('admin.venueCount', { count: list.length })}
                </AppText>
              </View>
              {list.map((v) => (
                <Pressable key={v.id} onPress={() => router.push({ pathname: '/admin/venue/[id]', params: { id: v.id } })} accessibilityRole="button" style={[adminStyles.card, adminStyles.row]}>
                  <View style={adminStyles.flex}>
                    <AppText variant="bodyLg" weight="bold">
                      {ta ? v.name_ta : v.name_en}
                    </AppText>
                    <AppText variant="body" color={colors.muted}>
                      {t('admin.sportCount', { count: v.venue_sports.length })} · {t('admin.unitCount', { count: v.venue_sports.reduce((n, s) => n + s.courts.length, 0) })}
                    </AppText>
                  </View>
                  <Badge tone={v.status === 'active' ? 'success' : 'plain'} label={t(`admin.status_${v.status}`)} />
                </Pressable>
              ))}
            </View>
          );
        })
      )}

      {adding ? (
        <View style={adminStyles.card}>
          <TextField label={t('admin.locationName')} value={name} onChangeText={setName} maxLength={60} />
          <TextField label={t('admin.tamilName')} value={nameTa} onChangeText={setNameTa} maxLength={60} />
          <TextField label={t('admin.wardNumber')} value={ward} onChangeText={(v) => setWard(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={3} />
          <AppText variant="body" color={colors.muted}>
            {t('admin.locationNote')}
          </AppText>
          <Button label={t('admin.saveLocation')} onPress={save} disabled={!valid} loading={busy} />
        </View>
      ) : (
        <Button variant="outline" label={t('admin.addLocation')} onPress={() => setAdding(true)} />
      )}
    </AdminPage>
  );
}
