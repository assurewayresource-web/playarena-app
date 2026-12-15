import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useAdminWrites, useAreas, useCoupons, type AdminCoupon } from '@/features/admin/api';
import { AdminPage, adminStyles, Loading, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { colors, radius } from '@/theme/tokens';

type Tab = 'active' | 'scheduled' | 'expired';

/** Screen 49 — Coupons. */
export default function Coupons() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const coupons = useCoupons();
  const areas = useAreas();
  const { setCoupon } = useAdminWrites();
  const [tab, setTab] = useState<Tab>('active');
  const refetch = coupons.refetch;
  useFocusEffect(useCallback(() => void refetch(), [refetch]));

  const today = dateKey(new Date());
  const phase = (c: AdminCoupon): Tab => (c.valid_until < today ? 'expired' : c.valid_from > today ? 'scheduled' : 'active');
  const shown = coupons.data?.filter((c) => phase(c) === tab) ?? [];
  const count = (k: Tab) => coupons.data?.filter((c) => phase(c) === k).length ?? 0;
  const day = (k: string) => new Date(`${k}T00:00:00`).toLocaleDateString(ta ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short' });
  const where = (c: AdminCoupon) => (c.location_ids ? c.location_ids.map((id) => { const a = areas.data?.find((x) => x.id === id); return a ? (ta ? a.name_ta : a.name_en) : id; }).join(', ') : t('admin.allLocations'));
  const title = (c: AdminCoupon) => {
    const what = c.kind === 'percent' ? t('coupon.generic_percent', { pct: c.value }) : t('coupon.generic_flat', { amount: Math.round(c.value / 100) });
    return c.max_discount ? `${what} · ${t('coupon.generic_max', { amount: Math.round(c.max_discount / 100) })}` : what;
  };

  return (
    <AdminPage title={t('admin.coupons')} footer={<Button label={`+ ${t('admin.createCoupon')}`} onPress={() => router.push('/admin/coupon-new')} />}>
      <View style={styles.tabs}>
        {(['active', 'scheduled', 'expired'] as const).map((k) => (
          <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={[styles.tab, tab === k && styles.tabOn]}>
            <AppText variant="body" weight="semibold" color={tab === k ? colors.primary : colors.muted}>
              {t(`admin.coupon_${k}`)}
              {k === 'active' ? ` (${count(k)})` : ''}
            </AppText>
          </Pressable>
        ))}
      </View>
      {!coupons.data ? <Loading error={coupons.error} retry={() => void coupons.refetch()} /> : null}
      {coupons.data && shown.length === 0 ? (
        <AppText variant="bodyLg" color={colors.muted} align="center">
          {t('admin.noCoupons')}
        </AppText>
      ) : null}
      {shown.map((c) => {
        const pct = c.total_limit ? Math.min(100, Math.round((c.used_count / c.total_limit) * 100)) : 0;
        return (
          <View key={c.code} style={adminStyles.card}>
            <View style={adminStyles.row}>
              <View style={styles.code}>
                <AppText variant="bodyLg" weight="bold" color={colors.primary}>
                  {c.code}
                </AppText>
              </View>
              <View style={adminStyles.flex} />
              {tab !== 'expired' ? <Switch value={c.active} onValueChange={(on) => void setCoupon(c.code, on).catch(showFailure(t('admin.saveFailed')))} accessibilityLabel={c.code} trackColor={{ false: colors.line2, true: colors.primary }} thumbColor={colors.white} /> : null}
            </View>
            <AppText variant="bodyLg" weight="bold">
              {title(c)}
            </AppText>
            <AppText variant="body" color={colors.muted}>
              {tab === 'scheduled' ? t('admin.from_date', { date: day(c.valid_from) }) : t('admin.till', { date: day(c.valid_until) })} · {where(c)}
              {c.sports ? ` · ${c.sports.map((s) => t(`sports.${s as 'badminton'}`)).join(', ')}` : ''}
            </AppText>
            <View style={adminStyles.row}>
              <AppText variant="body" color={colors.muted} style={adminStyles.flex}>
                {c.total_limit ? t('admin.usedOf', { used: c.used_count, total: c.total_limit }) : t('admin.used', { used: c.used_count })}
              </AppText>
              {c.total_limit ? (
                <AppText variant="body" weight="bold">
                  {pct}%
                </AppText>
              ) : null}
            </View>
            {c.total_limit ? (
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${pct}%` }]} />
              </View>
            ) : null}
            {c.kind === 'flat' ? null : null}
          </View>
        );
      })}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 20, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { paddingVertical: 10, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.primary },
  code: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.primary50 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.bg2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.primary },
});
