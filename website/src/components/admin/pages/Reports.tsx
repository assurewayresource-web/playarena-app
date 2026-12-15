'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { bookingsCsv, daysBetween, gstSummary, occupancyBySport, refundsCsv, revenueByDay } from '@/lib/admin/reports';
import { change } from '@/lib/admin/stats';
import { backend } from '@/lib/backend';
import { formatRupees } from '@/lib/booking/pricing';
import { parseDateKey } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { SPORT_CODES } from '@/lib/profile';

import { Icon } from '../../Icon';
import { inputClass } from '../../Overlay';
import { Chip } from '../../ui';
import { AdminTitle, AreaSelect, LoadState, Panel, plusDays, todayKey, useAdminData } from '../kit';
import { bookingsAt, courtHoursPerDay, saveFile, venuesIn } from '../shared';

type Range = 'week' | 'month' | 'lastMonth' | 'custom';

function dates(range: Range, custom: { from: string; to: string }) {
  const n = new Date();
  const day = (y: number, m: number, d: number) => {
    const x = new Date(y, m, d);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  };
  if (range === 'custom') {
    const len = daysBetween(custom.from, custom.to);
    return { ...custom, prevFrom: plusDays(custom.from, -len), prevTo: plusDays(custom.from, -1) };
  }
  if (range === 'week') return { from: day(n.getFullYear(), n.getMonth(), n.getDate() - 6), to: day(n.getFullYear(), n.getMonth(), n.getDate()), prevFrom: day(n.getFullYear(), n.getMonth(), n.getDate() - 13), prevTo: day(n.getFullYear(), n.getMonth(), n.getDate() - 7) };
  const m = range === 'month' ? n.getMonth() : n.getMonth() - 1;
  return { from: day(n.getFullYear(), m, 1), to: day(n.getFullYear(), m + 1, 0), prevFrom: day(n.getFullYear(), m - 1, 1), prevTo: day(n.getFullYear(), m, 0) };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Web page 37 — Reports (app screen 51): revenue, occupancy by sport, CSV exports and the GST summary. */
export function ReportsPage() {
  const { t, lang } = useT();
  const [range, setRange] = useState<Range>('week');
  const [custom, setCustom] = useState({ from: plusDays(todayKey(), -13), to: todayKey() });
  const [area, setArea] = useState<string | null>(null);
  const r = dates(range, custom);
  const data = useAdminData(async () => {
    const [now, before, venues, areas] = await Promise.all([backend.reportBookings(r.from, r.to), backend.reportBookings(r.prevFrom, r.prevTo), backend.adminVenues(), backend.adminLocations()]);
    return { now, before, venues, areas };
  }, [r.from, r.to]);

  return (
    <>
      <AdminTitle title={t('admin.reports')} actions={data.data && <AreaSelect areas={data.data.areas} value={area} onChange={setArea} />} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {(['week', 'month', 'lastMonth', 'custom'] as const).map((k) => (
          <Chip key={k} selected={range === k} onClick={() => setRange(k)}>
            {k === 'custom' ? t('web.admin.customRange') : t(`admin.range_${k}`)}
          </Chip>
        ))}
        {range === 'custom' && (
          <span className="flex items-center gap-2">
            <input type="date" aria-label={t('admin.from')} value={custom.from} max={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} className={`${inputClass(false)} h-9 w-auto text-[13px]`} />
            –
            <input type="date" aria-label={t('admin.to')} value={custom.to} min={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} className={`${inputClass(false)} h-9 w-auto text-[13px]`} />
          </span>
        )}
      </div>
      <LoadState loaded={data}>
        {() => {
          const d = data.data!;
          const shown = venuesIn(d.venues, d.areas, area);
          const list = bookingsAt(d.now, shown);
          const prevList = bookingsAt(d.before, shown);
          const perDay = revenueByDay(list, r.from, r.to);
          const revenue = perDay.reduce((s, x) => s + x.revenue, 0);
          const delta = change(revenue, revenueByDay(prevList, r.prevFrom, r.prevTo).reduce((s, x) => s + x.revenue, 0));
          const capacity = Object.fromEntries(SPORT_CODES.map((s) => [s, courtHoursPerDay(shown, s)]));
          const occupancy = occupancyBySport(list, capacity, r.from, r.to).sort((a, b) => b.percent - a.percent);
          const gst = gstSummary(list);
          const venueName = (id: string) => d.venues.find((v) => v.id === id)?.name_en ?? id;
          const areaName = area ? (d.areas.find((a) => a.id === area)?.name_en ?? '') : t('admin.allLocations');
          const period = `${shortDate(parseDateKey(r.from), t, lang)} – ${shortDate(parseDateKey(r.to), t, lang)}`;
          const file = (kind: string) => `PlayArena-${kind}-${r.from}-to-${r.to}`;

          const gstPrint = () => {
            const money = (p: number) => `₹${(p / 100).toFixed(2)}`;
            const row = (cells: string[], bold = false) => `<tr>${cells.map((c, i) => `<td style="padding:8px;border-bottom:1px solid #EAECF0;${i ? 'text-align:right;' : ''}${bold ? 'font-weight:bold' : ''}">${esc(c)}</td>`).join('')}</tr>`;
            const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(file('gst'))}</title></head><body style="font-family:sans-serif;color:#0B1220;padding:32px">
<h1 style="color:#1D4ED8;margin:0">PlayArena</h1><h2>${esc(t('admin.gstSummary'))}</h2><p style="color:#667085">${esc(r.from)} – ${esc(r.to)} · ${esc(areaName)}</p>
<table style="width:100%;border-collapse:collapse">${row([t('admin.sport'), t('admin.gross'), t('admin.taxable'), 'GST 18%'], true)}${gst.rows.map((x) => row([t(`sports.${x.sport}`), money(x.gross), money(x.taxable), money(x.gst)])).join('')}${row([t('admin.total'), money(gst.total.gross), money(gst.total.taxable), money(gst.total.gst)], true)}</table>
<p>CGST 9%: ${money(gst.cgst)} · SGST 9%: ${money(gst.sgst)}</p><p style="color:#667085;font-size:12px">${esc(t('admin.gstNote'))}</p><script>window.onload=()=>window.print()</script></body></html>`;
            const w = window.open('', '_blank');
            if (w) {
              w.document.write(html);
              w.document.close();
            } else saveFile(`${file('gst')}.html`, html, 'text/html');
          };

          const exports = [
            { label: t('admin.bookingsReport'), sub: t('web.admin.bookingsCsvSub'), run: () => saveFile(`${file('bookings')}.csv`, bookingsCsv(list, venueName), 'text/csv') },
            { label: t('admin.gstSummary'), sub: t('web.admin.gstPdfSub'), run: gstPrint },
            { label: t('admin.refundsReport'), sub: t('web.admin.refundsCsvSub'), run: () => saveFile(`${file('refunds')}.csv`, refundsCsv(list, venueName), 'text/csv') },
          ];

          // Revenue line (SVG), 0 at the bottom.
          const top = Math.max(1, ...perDay.map((x) => x.revenue));
          const bottom = Math.min(0, ...perDay.map((x) => x.revenue));
          const W = 600;
          const H = 180;
          const pts = perDay.map((x, i) => [perDay.length === 1 ? W / 2 : (i / (perDay.length - 1)) * W, H - ((x.revenue - bottom) / (top - bottom)) * (H - 10) - 5]);
          const line = pts.map((p) => p.join(',')).join(' ');

          return (
            <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
              <div className="flex min-w-0 flex-col gap-5">
                <Panel
                  title={t('admin.stat_revenue')}
                  sub={period}
                  actions={
                    <p className="text-right">
                      <span className="text-[26px] font-extrabold">{formatRupees(revenue)}</span>{' '}
                      <span className={`text-[12px] font-semibold ${delta === null ? 'text-muted2' : delta >= 0 ? 'text-success' : 'text-error'}`}>
                        {delta === null ? t('admin.noCompare') : t('web.admin.vsLastPeriod', { pct: `${delta >= 0 ? '+' : ''}${delta}%` })}
                      </span>
                    </p>
                  }
                >
                  <svg viewBox={`0 0 ${W} ${H}`} className="h-48 w-full" preserveAspectRatio="none" role="img" aria-label={perDay.map((x) => `${x.date}: ${formatRupees(x.revenue)}`).join(', ')}>
                    {[0.25, 0.5, 0.75].map((f) => (
                      <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="var(--color-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                    ))}
                    <polygon points={`0,${H} ${line} ${W},${H}`} fill="var(--color-primary50)" />
                    <polyline points={line} fill="none" stroke="var(--color-primary)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <div className="mt-1 flex justify-between text-[11px] text-muted">
                    <span>{shortDate(parseDateKey(r.from), t, lang)}</span>
                    <span>{shortDate(parseDateKey(r.to), t, lang)}</span>
                  </div>
                  <p className="mt-3 text-[13px] text-muted">
                    {t('admin.bookingCount', { count: list.filter((b) => b.status === 'confirmed').length })} · {t('admin.stat_refunds')}: {formatRupees(list.reduce((s, b) => s + (b.refund_amount ?? 0), 0))}
                  </p>
                </Panel>
                <Panel title={t('admin.occupancyBySport')}>
                  <ul className="flex flex-col gap-3">
                    {occupancy.map((o) => (
                      <li key={o.sport} className="grid grid-cols-[110px_1fr_48px] items-center gap-3 text-[14px]">
                        <span className="font-semibold">{t(`sports.${o.sport}`)}</span>
                        <span className="h-2.5 overflow-hidden rounded-full bg-bg2">
                          <span className="block h-full rounded-full bg-primary" style={{ width: `${o.percent}%` }} />
                        </span>
                        <span className="text-right font-bold">{o.percent}%</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
                <Panel title={t('admin.gstSummary')} sub={t('admin.gstNote')}>
                  <div className="-mx-5 overflow-x-auto">
                    <table className="w-full min-w-[480px] text-[14px]">
                      <thead className="bg-bg3 text-[12px] text-muted">
                        <tr>
                          <th className="px-5 py-2 text-left font-semibold">{t('admin.sport')}</th>
                          <th className="py-2 text-right font-semibold">{t('admin.gross')}</th>
                          <th className="py-2 text-right font-semibold">{t('admin.taxable')}</th>
                          <th className="px-5 py-2 text-right font-semibold">GST 18%</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {gst.rows.map((x) => (
                          <tr key={x.sport}>
                            <td className="px-5 py-2">{t(`sports.${x.sport}`)}</td>
                            <td className="py-2 text-right">{formatRupees(x.gross)}</td>
                            <td className="py-2 text-right">{formatRupees(x.taxable)}</td>
                            <td className="px-5 py-2 text-right">{formatRupees(x.gst)}</td>
                          </tr>
                        ))}
                        <tr className="font-bold">
                          <td className="px-5 py-2">{t('admin.total')}</td>
                          <td className="py-2 text-right">{formatRupees(gst.total.gross)}</td>
                          <td className="py-2 text-right">{formatRupees(gst.total.taxable)}</td>
                          <td className="px-5 py-2 text-right">{formatRupees(gst.total.gst)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2 text-[13px] text-muted">
                    CGST 9%: {formatRupees(gst.cgst)} · SGST 9%: {formatRupees(gst.sgst)}
                  </p>
                </Panel>
              </div>
              <Panel title={t('web.admin.exports')} sub={`${period} · ${areaName}`} className="self-start">
                <ul className="divide-y divide-line">
                  {exports.map((x) => (
                    <li key={x.label} className="flex items-center gap-3 py-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary50 text-primary">
                        <Icon name="file" size={18} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-bold">{x.label}</span>
                        <span className="block text-[12px] text-muted">{x.sub}</span>
                      </span>
                      <button type="button" onClick={x.run} aria-label={`${t('web.admin.download')} ${x.label}`} className="flex size-9 items-center justify-center rounded-lg bg-primary50 text-primary hover:bg-primary200/60">
                        <Icon name="download" size={17} />
                      </button>
                    </li>
                  ))}
                </ul>
              </Panel>
            </div>
          );
        }}
      </LoadState>
    </>
  );
}
