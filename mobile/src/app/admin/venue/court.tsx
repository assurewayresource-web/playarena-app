import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { UNIT, useAdminWrites, useVenues, type AdminSport, type AdminVenue, type Court } from '@/features/admin/api';
import { AdminPage, adminStyles, Label, Loading, Segmented, showFailure } from '@/features/admin/ui';
import { formatRupees } from '@/features/booking/pricing';
import { formatHour } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const SURFACES = ['synthetic', 'wooden', 'concrete', 'canvas'] as const;

/** Screen 44 — Add court, table or ring. */
export default function AddCourt() {
  const { venueId, sportId } = useLocalSearchParams<{ venueId: string; sportId: string }>();
  const venues = useVenues();
  const venue = venues.data?.find((v) => v.id === venueId);
  const sport = venue?.venue_sports.find((s) => String(s.id) === sportId);
  const { t } = useTranslation();
  if (!venue || !sport)
    return (
      <AdminPage title={t('admin.add_court')}>
        {venues.data ? <AppText variant="bodyLg" color={colors.muted} align="center">{t('admin.noMatch')}</AppText> : <Loading error={venues.error} retry={() => void venues.refetch()} />}
      </AdminPage>
    );
  return <Form venue={venue} sport={sport} />;
}

function Form({ venue, sport }: { venue: AdminVenue; sport: AdminSport }) {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { addCourt } = useAdminWrites();
  const unit = UNIT[sport.sport_code];
  const number = Math.max(0, ...sport.courts.map((c) => c.number)) + 1;
  const [name, setName] = useState(`${t(`admin.unit_${unit}`)} ${number}`);
  const [type, setType] = useState<Court['type']>('indoor');
  const [surface, setSurface] = useState<(typeof SURFACES)[number]>('synthetic');
  const [days, setDays] = useState<number[]>([...DAYS]);
  const [status, setStatus] = useState<Court['status']>('active');
  const [busy, setBusy] = useState(false);
  const opens = parseInt(venue.opens_at, 10);
  const closes = parseInt(venue.closes_at, 10);

  const save = () => {
    setBusy(true);
    addCourt({ venue_sport_id: sport.id, number, name: name.trim(), type, surface, operating_days: days, status }).then(() => router.back(), (e: unknown) => {
      setBusy(false);
      showFailure(t('admin.saveFailed'))(e);
    });
  };

  return (
    <AdminPage
      title={t(`admin.add_${unit}`)}
      subtitle={`${t(`sports.${sport.sport_code}`)} · ${ta ? venue.name_ta : venue.name_en}`}
      footer={<Button label={t(`admin.add_${unit}`)} onPress={save} disabled={!name.trim() || !days.length} loading={busy} />}
    >
      <TextField label={t('admin.courtName')} value={name} onChangeText={setName} maxLength={40} />
      <Label>{t('admin.type')}</Label>
      <Segmented value={type} onChange={setType} options={(['indoor', 'outdoor'] as const).map((key) => ({ key, label: t(`admin.type_${key}`) }))} />
      <Label>{t('admin.surface')}</Label>
      <View style={adminStyles.wrap}>
        {SURFACES.map((s) => (
          <Chip key={s} label={t(`admin.surface_${s}`)} selected={surface === s} onPress={() => setSurface(s)} />
        ))}
      </View>
      <Label>{t('admin.days')}</Label>
      <View style={adminStyles.wrap}>
        {DAYS.map((d) => (
          <Chip key={d} role="button" label={t(`admin.day_${d}`)} selected={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort())} />
        ))}
      </View>
      <AppText variant="body" color={colors.muted}>
        {t('admin.venueHours', { from: formatHour(opens), to: formatHour(closes) })}
      </AppText>
      <Label>{t('admin.status')}</Label>
      <Segmented value={status} onChange={setStatus} options={(['active', 'maintenance', 'hidden'] as const).map((key) => ({ key, label: t(`admin.court_${key}`) }))} />
      <View style={[adminStyles.card, { borderRadius: radius.lg, backgroundColor: colors.primary50, borderColor: colors.primary200 }]}>
        <AppText variant="body" color={colors.primary900}>
          {t('admin.slotsInfo', { count: closes - opens, price: formatRupees(sport.base_price) })}
        </AppText>
      </View>
    </AdminPage>
  );
}
