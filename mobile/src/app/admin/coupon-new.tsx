import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useAreas } from '@/features/admin/api';
import { AdminPage, adminStyles, Label, Segmented, Stepper, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';

const SPORTS = ['badminton', 'table_tennis', 'chess', 'boxing'] as const;
const digits = (v: string) => v.replace(/\D/g, '');
const addDays = (key: string, n: number) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n));
};

/** Screen 50 — Create coupon. */
export default function CreateCoupon() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const areas = useAreas();
  const { addCoupon } = useAdminWrites();
  const today = dateKey(new Date());
  const [code, setCode] = useState('');
  const [kind, setKind] = useState<'percent' | 'flat'>('percent');
  const [value, setValue] = useState('');
  const [max, setMax] = useState('');
  const [from, setFrom] = useState(today);
  const [until, setUntil] = useState(addDays(today, 30));
  const [sports, setSports] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [perUser, setPerUser] = useState('1');
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const day = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const number = Number(value);
  const valid = /^[A-Z0-9]{3,20}$/.test(code) && number > 0 && (kind === 'flat' || number <= 100);
  const toggle = (list: string[], set: (l: string[]) => void, item: string) => set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  const save = () => {
    setBusy(true);
    addCoupon({
      code,
      kind,
      value: kind === 'percent' ? number : number * 100,
      max_discount: kind === 'percent' && Number(max) > 0 ? Number(max) * 100 : null,
      valid_from: from,
      valid_until: until,
      sports: sports.length ? sports : null,
      location_ids: locations.length ? locations : null,
      per_user_limit: Number(perUser) > 0 ? Number(perUser) : null,
      total_limit: Number(total) > 0 ? Number(total) : null,
    }).then(() => router.back(), (e: unknown) => {
      setBusy(false);
      // A duplicate code is the likely failure.
      showFailure(t('admin.saveFailed'))(e);
    });
  };

  return (
    <AdminPage title={t('admin.createCoupon')} footer={<Button label={t('admin.createCoupon')} onPress={save} disabled={!valid} loading={busy} />}>
      <TextField label={t('admin.couponCode')} value={code} onChangeText={(v) => setCode(v.toUpperCase().replace(/[^A-Z0-9]/g, ''))} autoCapitalize="characters" maxLength={20} />
      <Label>{t('admin.discountType')}</Label>
      <Segmented value={kind} onChange={setKind} options={[{ key: 'percent', label: t('admin.percentage') }, { key: 'flat', label: t('admin.flat') }]} />
      <View style={adminStyles.row}>
        <View style={adminStyles.flex}>
          <TextField label={kind === 'percent' ? t('admin.discountPct') : t('admin.discountFlat')} value={value} onChangeText={(v) => setValue(digits(v))} keyboardType="number-pad" maxLength={5} />
        </View>
        {kind === 'percent' ? (
          <View style={adminStyles.flex}>
            <TextField label={t('admin.maxDiscount')} value={max} onChangeText={(v) => setMax(digits(v))} keyboardType="number-pad" maxLength={5} />
          </View>
        ) : null}
      </View>
      <View style={adminStyles.row}>
        <Stepper label={t('admin.validFrom')} value={day(from)} onMinus={from > today ? () => setFrom(addDays(from, -1)) : undefined} onPlus={() => { setFrom(addDays(from, 1)); if (until < addDays(from, 1)) setUntil(addDays(from, 1)); }} />
        <Stepper label={t('admin.validUntil')} value={day(until)} onMinus={until > from ? () => setUntil(addDays(until, -1)) : undefined} onPlus={() => setUntil(addDays(until, 1))} />
      </View>
      <Label>{t('admin.appliesTo')}</Label>
      <View style={adminStyles.wrap}>
        <Chip label={t('admin.allSports')} selected={sports.length === 0} onPress={() => setSports([])} />
        {SPORTS.map((s) => (
          <Chip key={s} role="button" label={t(`sports.${s}`)} selected={sports.includes(s)} onPress={() => toggle(sports, setSports, s)} />
        ))}
      </View>
      <Label>{t('admin.locations')}</Label>
      <View style={adminStyles.wrap}>
        <Chip label={t('admin.allLocations')} selected={locations.length === 0} onPress={() => setLocations([])} />
        {areas.data?.map((a) => (
          <Chip key={a.id} role="button" label={ta ? a.name_ta : a.name_en} selected={locations.includes(a.id)} onPress={() => toggle(locations, setLocations, a.id)} />
        ))}
      </View>
      <View style={adminStyles.row}>
        <View style={adminStyles.flex}>
          <TextField label={t('admin.perPlayerUses')} value={perUser} onChangeText={(v) => setPerUser(digits(v))} keyboardType="number-pad" maxLength={3} />
        </View>
        <View style={adminStyles.flex}>
          <TextField label={t('admin.totalUses')} value={total} onChangeText={(v) => setTotal(digits(v))} keyboardType="number-pad" maxLength={6} />
        </View>
      </View>
    </AdminPage>
  );
}
