import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { UNIT, previewBlock, useAdminWrites, useHasPin, useVenues, type BlockInput, type BlockReason, type SportCode } from '@/features/admin/api';
import { weekdayOf } from '@/features/admin/blocks';
import { AdminPage, adminStyles, Label, Loading, Stepper, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { formatRupees } from '@/features/booking/pricing';
import { formatHour } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

const REASONS: BlockReason[] = ['holiday', 'maintenance', 'rain', 'power', 'event', 'coaching'];
const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n));
};

/** Screen 48 — Block slots. Cancelling players' bookings needs the admin PIN. */
export default function BlockSlots() {
  const { venueId } = useLocalSearchParams<{ venueId: string }>();
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const venues = useVenues();
  const hasPin = useHasPin();
  const { blockSlots, setPin } = useAdminWrites();
  const venue = venues.data?.find((v) => v.id === venueId);
  const today = dateKey(new Date());

  const [target, setTarget] = useState<{ sport: SportCode; court: number } | null>(null);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [wholeDay, setWholeDay] = useState(true);
  const [startHour, setStartHour] = useState(9);
  const [endHour, setEndHour] = useState(11);
  const [weekly, setWeekly] = useState(false);
  const [reason, setReason] = useState<BlockReason>('maintenance');
  const [note, setNote] = useState('');
  const [pin, setPinText] = useState('');
  const [busy, setBusy] = useState(false);

  const input: BlockInput = {
    venue_id: venueId,
    sport_code: target?.sport ?? null,
    court_no: target?.court ?? null,
    date_from: from,
    date_to: weekly ? null : to,
    start_hour: wholeDay ? null : startHour,
    end_hour: wholeDay ? null : endHour,
    recurrence: weekly ? 'weekly' : 'none',
    weekday: weekly ? weekdayOf(from) : null,
    reason,
    note: note.trim() || null,
  };
  const preview = useQuery({ queryKey: ['admin', 'block-preview', JSON.stringify(input)], queryFn: () => previewBlock(input), gcTime: 0 });
  const affected = preview.data ?? null;

  if (!venue)
    return (
      <AdminPage title={t('admin.addBlock')}>
        <Loading error={venues.error} retry={() => void venues.refetch()} />
      </AdminPage>
    );

  const n = affected?.bookings ?? 0;
  const needsNewPin = hasPin.data === false;
  const dateLabel = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const ready = affected !== null && (n === 0 || /^\d{4,6}$/.test(pin));

  const confirm = async () => {
    setBusy(true);
    try {
      if (n > 0 && needsNewPin) {
        const made = await setPin(pin, null);
        if (made !== 'ok') return Alert.alert(t('admin.pinProblem_format'));
      }
      const r = await blockSlots(input, pin);
      if (r.error) return Alert.alert(t(`admin.pinProblem_${r.error}`));
      Alert.alert(t('admin.blocked'), r.bookings ? t('admin.blockedRefunded', { count: r.bookings, amount: formatRupees(r.amount ?? 0) }) : t('admin.blockedNone'), [{ text: t('downloads.ok'), onPress: () => router.back() }]);
    } catch (e) {
      showFailure(t('admin.saveFailed'))(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminPage
      title={t('admin.blockSlots')}
      subtitle={ta ? venue.name_ta : venue.name_en}
      footer={
        <Button
          label={n > 0 ? t('admin.blockRefund', { count: n }) : t('admin.blockSlots')}
          onPress={() => void confirm()}
          disabled={!ready}
          loading={busy}
          style={n > 0 ? { backgroundColor: colors.error, borderColor: colors.error } : undefined}
        />
      }
    >
      <Label>{t('admin.court')}</Label>
      <View style={adminStyles.wrap}>
        <Chip label={t('admin.allCourts')} selected={!target} onPress={() => setTarget(null)} />
        {venue.venue_sports.flatMap((s) =>
          [...s.courts].sort((a, b) => a.number - b.number).map((c) => (
            <Chip key={c.id} label={`${t(`sports.${s.sport_code}`)} · ${c.name ?? `${t(`admin.unit_${UNIT[s.sport_code]}`)} ${c.number}`}`} selected={target?.sport === s.sport_code && target.court === c.number} onPress={() => setTarget({ sport: s.sport_code, court: c.number })} />
          )),
        )}
      </View>

      <View style={adminStyles.row}>
        <Stepper label={weekly ? t('admin.startingOn') : t('admin.date')} value={dateLabel(from)} onMinus={from > today ? () => { setFrom(addDays(from, -1)); if (to < addDays(from, -1)) setTo(addDays(from, -1)); } : undefined} onPlus={() => { setFrom(addDays(from, 1)); if (to < addDays(from, 1)) setTo(addDays(from, 1)); }} />
        {!weekly ? <Stepper label={t('admin.lastDay')} value={dateLabel(to)} onMinus={to > from ? () => setTo(addDays(to, -1)) : undefined} onPlus={() => setTo(addDays(to, 1))} /> : null}
      </View>
      <View style={adminStyles.row}>
        <AppText variant="bodyLg" style={adminStyles.flex}>
          {t('admin.wholeDay')}
        </AppText>
        <Switch value={wholeDay} onValueChange={setWholeDay} accessibilityLabel={t('admin.wholeDay')} trackColor={{ false: colors.line2, true: colors.primary }} thumbColor={colors.white} />
      </View>
      {!wholeDay ? (
        <View style={adminStyles.row}>
          <Stepper label={t('admin.from')} value={formatHour(startHour)} onMinus={() => setStartHour(Math.max(0, startHour - 1))} onPlus={() => setStartHour(Math.min(endHour - 1, startHour + 1))} />
          <Stepper label={t('admin.to')} value={formatHour(endHour)} onMinus={() => setEndHour(Math.max(startHour + 1, endHour - 1))} onPlus={() => setEndHour(Math.min(24, endHour + 1))} />
        </View>
      ) : null}
      <View style={adminStyles.row}>
        <AppText variant="bodyLg" style={adminStyles.flex}>
          {t('admin.repeatWeekly', { day: t(`admin.dayFull_${weekdayOf(from) as 1}`) })}
        </AppText>
        <Switch value={weekly} onValueChange={setWeekly} accessibilityLabel={t('admin.repeatWeekly', { day: '' })} trackColor={{ false: colors.line2, true: colors.primary }} thumbColor={colors.white} />
      </View>

      <Label>{t('admin.reason')}</Label>
      <View style={adminStyles.wrap}>
        {REASONS.map((r) => (
          <Chip key={r} label={t(`admin.reason_${r}`)} selected={reason === r} onPress={() => setReason(r)} />
        ))}
      </View>
      <TextField label={t('admin.note')} value={note} onChangeText={setNote} maxLength={200} />

      {affected ? (
        <View style={[adminStyles.card, n > 0 ? { backgroundColor: colors.errorBg, borderColor: colors.errorBg } : { backgroundColor: colors.successBg, borderColor: colors.successBg }, { borderRadius: radius.lg }]}>
          <View style={adminStyles.row}>
            <AppText variant="bodyLg" weight="bold" color={n > 0 ? colors.error : colors.success} style={adminStyles.flex}>
              {n > 0 ? t('admin.bookingsAffected', { count: n }) : t('admin.noneAffected')}
            </AppText>
            {n > 0 ? (
              <AppText variant="bodyLg" weight="bold" color={colors.error}>
                {formatRupees(affected.amount)}
              </AppText>
            ) : null}
          </View>
          {n > 0 ? (
            <AppText variant="body" color={colors.error}>
              {t('admin.refundNote')}
            </AppText>
          ) : null}
        </View>
      ) : (
        <Loading error={null} retry={() => undefined} />
      )}
      {n > 0 ? (
        <TextField label={needsNewPin ? t('admin.createPin') : t('admin.confirmPin')} value={pin} onChangeText={(v) => setPinText(v.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6} hint={needsNewPin ? t('admin.createPinHint') : undefined} />
      ) : null}
    </AdminPage>
  );
}
