import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Chip';
import { useAreas, useReportBookings, useVenues } from '@/features/admin/api';
import { saveCsv, savePdfReport } from '@/features/admin/export';
import { bookingsCsv, daysBetween, eachDay, gstSummary, occupancyBySport, refundsCsv, revenueByDay } from '@/features/admin/reports';
import { change } from '@/features/admin/stats';
import { AdminPage, adminStyles, Badge, Loading, showFailure } from '@/features/admin/ui';
import { dateKey } from '@/features/venues/availability';
import { formatRupees } from '@/features/booking/pricing';
import { colors, radius } from '@/theme/tokens';

type Range = 'week' | 'month' | 'lastMonth';
const SPORTS = ['badminton', 'table_tennis', 'chess', 'boxing'] as const;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function dates(range: Range): { from: string; to: string; prevFrom: string; prevTo: string } {
  const n = new Date();
  const day = (y: number, m: number, d: number) => dateKey(new Date(y, m, d));
  if (range === 'week') return { from: day(n.getFullYear(), n.getMonth(), n.getDate() - 6), to: day(n.getFullYear(), n.getMonth(), n.getDate()), prevFrom: day(n.getFullYear(), n.getMonth(), n.getDate() - 13), prevTo: day(n.getFullYear(), n.getMonth(), n.getDate() - 7) };
  const m = range === 'month' ? n.getMonth() : n.getMonth() - 1;
  return { from: day(n.getFullYear(), m, 1), to: day(n.getFullYear(), m + 1, 0), prevFrom: day(n.getFullYear(), m - 1, 1), prevTo: day(n.getFullYear(), m, 0) };
}

/** Screen 51 — Reports. */
export default function Reports() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const [range, setRange] = useState<Range>('week');
  const [area, setArea] = useState<string | null>(null);
  const r = dates(range);
  const now = useReportBookings(r.from, r.to);
  const before = useReportBookings(r.prevFrom, r.prevTo);
  const venues = useVenues();
  const areas = useAreas();

  const wards = new Set(areas.data?.find((a) => a.id === area)?.wards.map((w) => w.id));
  const shown = (venues.data ?? []).filter((v) => !area || wards.has(v.ward_id));
  const ids = new Set(shown.map((v) => v.id));
  const venueName = (id: string) => venues.data?.find((v) => v.id === id)?.name_en ?? id;
  const list = (now.data ?? []).filter((b) => ids.has(b.venue_id));
  const prevList = (before.data ?? []).filter((b) => ids.has(b.venue_id));

  const perDay = revenueByDay(list, r.from, r.to);
  const revenue = perDay.reduce((s, d) => s + d.revenue, 0);
  const previous = revenueByDay(prevList, r.prevFrom, r.prevTo).reduce((s, d) => s + d.revenue, 0);
  const delta = change(revenue, previous);
  const top = Math.max(1, ...perDay.map((d) => d.revenue));
  const capacity = Object.fromEntries(SPORTS.map((s) => [s, shown.filter((v) => v.status === 'active').reduce((n, v) => n + (parseInt(v.closes_at, 10) - parseInt(v.opens_at, 10)) * (v.venue_sports.find((x) => x.sport_code === s)?.courts.filter((c) => c.status === 'active').length ?? 0), 0)]));
  const occupancy = occupancyBySport(list, capacity, r.from, r.to);
  const file = (kind: string, ext: string) => `PlayArena-${kind}-${r.from}-to-${r.to}`;
  const failed = showFailure(t('ticket.failedTitle'));

  const gstPdf = () => {
    const g = gstSummary(list);
    const money = (p: number) => `₹${(p / 100).toFixed(2)}`;
    const row = (cells: string[], bold = false) => `<tr>${cells.map((c, i) => `<td style="padding:8px;border-bottom:1px solid #EAECF0;${i ? 'text-align:right;' : ''}${bold ? 'font-weight:bold' : ''}">${esc(c)}</td>`).join('')}</tr>`;
    const html = `<html><head><meta charset="utf-8"></head><body style="font-family:sans-serif;color:#0B1220;padding:32px">
<h1 style="color:#1D4ED8;margin:0">PlayArena</h1><h2>${esc(t('admin.gstSummary'))}</h2><p style="color:#667085">${esc(r.from)} – ${esc(r.to)}${area ? ' · ' + esc(areas.data?.find((a) => a.id === area)?.name_en ?? '') : ''}</p>
<table style="width:100%;border-collapse:collapse">${row([t('admin.sport'), t('admin.gross'), t('admin.taxable'), 'GST 18%'], true)}${g.rows.map((x) => row([t(`sports.${x.sport as 'badminton'}`), money(x.gross), money(x.taxable), money(x.gst)])).join('')}${row([t('admin.total'), money(g.total.gross), money(g.total.taxable), money(g.total.gst)], true)}</table>
<p>CGST 9%: ${money(g.cgst)} · SGST 9%: ${money(g.sgst)}</p><p style="color:#667085;font-size:12px">${esc(t('admin.gstNote'))}</p></body></html>`;
    void savePdfReport(file('gst', 'pdf'), html, t).catch(failed);
  };

  const exports = [
    { icon: 'file-text', label: t('admin.bookingsReport'), tag: 'CSV', run: () => void saveCsv(file('bookings', 'csv'), bookingsCsv(list, venueName), t).catch(failed) },
    { icon: 'dollar-sign', label: t('admin.gstSummary'), tag: 'PDF', run: gstPdf },
    { icon: 'rotate-cw', label: t('admin.refundsReport'), tag: 'CSV', run: () => void saveCsv(file('refunds', 'csv'), refundsCsv(list, venueName), t).catch(failed) },
  ] as const;

  return (
    <AdminPage title={t('admin.reports')}>
      <View style={adminStyles.wrap}>
        {(['week', 'month', 'lastMonth'] as const).map((k) => (
          <Chip key={k} label={t(`admin.range_${k}`)} selected={range === k} onPress={() => setRange(k)} />
        ))}
      </View>
      <View style={adminStyles.wrap}>
        <Chip label={t('admin.allLocations')} selected={!area} onPress={() => setArea(null)} />
        {areas.data?.map((a) => (
          <Chip key={a.id} label={ta ? a.name_ta : a.name_en} selected={area === a.id} onPress={() => setArea(a.id)} />
        ))}
      </View>
      {!now.data || !venues.data ? (
        <Loading error={now.error ?? venues.error} retry={() => void Promise.all([now.refetch(), venues.refetch()])} />
      ) : (
        <>
          <View style={adminStyles.card}>
            <View style={adminStyles.row}>
              <View style={adminStyles.flex}>
                <AppText variant="body" color={colors.muted}>
                  {t('admin.stat_revenue')}
                </AppText>
                <AppText variant="sheetTitle">{formatRupees(revenue)}</AppText>
              </View>
              {delta !== null ? <Badge tone={delta >= 0 ? 'success' : 'warning'} label={`${delta >= 0 ? '+' : ''}${delta}%`} /> : null}
            </View>
            <View style={styles.bars}>
              {perDay.map((d) => (
                <View key={d.date} style={styles.barCol}>
                  <View style={[styles.bar, { height: Math.max(4, (110 * Math.max(0, d.revenue)) / top), backgroundColor: d.revenue === Math.max(...perDay.map((x) => x.revenue)) && d.revenue > 0 ? colors.primary : colors.primary200 }]} />
                </View>
              ))}
            </View>
            <View style={styles.labels}>
              <AppText variant="caption" color={colors.muted}>
                {eachDay(r.from, r.to)[0].slice(5)}
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                {t('admin.daysCount', { count: daysBetween(r.from, r.to) })}
              </AppText>
              <AppText variant="caption" color={colors.muted}>
                {r.to.slice(5)}
              </AppText>
            </View>
          </View>
          <View style={adminStyles.card}>
            <AppText variant="bodyLg" weight="bold">
              {t('admin.occupancyBySport')}
            </AppText>
            {occupancy.map((o) => (
              <View key={o.sport} style={adminStyles.row}>
                <AppText variant="body" style={styles.sport}>
                  {t(`sports.${o.sport as 'badminton'}`)}
                </AppText>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${o.percent}%` }]} />
                </View>
                <AppText variant="body" weight="bold" style={styles.pct}>
                  {o.percent}%
                </AppText>
              </View>
            ))}
          </View>
          <View style={adminStyles.card}>
            {exports.map((e) => (
              <Pressable key={e.label} onPress={e.run} accessibilityRole="button" style={[adminStyles.row, styles.export]}>
                <Feather name={e.icon} size={20} color={colors.ink} />
                <AppText variant="bodyLg" weight="semibold" style={adminStyles.flex}>
                  {e.label}
                </AppText>
                <Badge tone="plain" label={e.tag} />
                <Feather name="download" size={18} color={colors.muted2} />
              </Pressable>
            ))}
          </View>
        </>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 120, marginTop: 8 },
  barCol: { flex: 1, justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 4 },
  labels: { flexDirection: 'row', justifyContent: 'space-between' },
  sport: { width: 92 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.bg2, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.sm, backgroundColor: colors.primary },
  pct: { width: 44, textAlign: 'right' },
  export: { paddingVertical: 10 },
});
