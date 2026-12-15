'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { CouponInput } from '@/lib/backend/api';
import type { CouponRow, LocationRow } from '@/lib/backend/types';
import { fromRow } from '@/lib/booking/coupons';
import { SPORT_CODES } from '@/lib/profile';

import { useCouponText } from '../../CouponText';
import { Icon } from '../../Icon';
import { inputClass } from '../../Overlay';
import { Button, Card, Chip, Segmented, Switch } from '../../ui';
import { AdminTitle, Drawer, ErrorNote, HourSelect, Labeled, LoadState, plusDays, todayKey, useAction, useAdminData } from '../kit';
import { areaLabel } from '../shared';

type Tab = 'active' | 'expired';
const digits = (v: string) => v.replace(/\D/g, '');

// No Scheduled tab any more (same as the app): a coupon that starts later is listed as active with its start date.
const tabOf = (c: CouponRow, today: string): Tab => (c.valid_until < today || (c.total_limit !== null && c.used_count >= c.total_limit) ? 'expired' : 'active');

/** Web page 36 — Coupons (app screens 49 + 50). Create coupon opens as a side panel. */
export function CouponsPage() {
  const { t } = useT();
  const text = useCouponText();
  const data = useAdminData(async () => {
    const [coupons, areas] = await Promise.all([backend.adminCoupons(), backend.adminLocations()]);
    return { coupons, areas };
  }, []);
  const [tab, setTab] = useState<Tab>('active');
  const [creating, setCreating] = useState(false);
  const act = useAction();
  const today = todayKey();

  return (
    <>
      <AdminTitle
        title={t('admin.coupons')}
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Icon name="plus" size={16} /> {t('admin.createCoupon')}
          </Button>
        }
      />
      <LoadState loaded={data}>
        {() => {
          const { coupons, areas } = data.data!;
          const counts = { active: 0, expired: 0 };
          coupons.forEach((c) => counts[tabOf(c, today)]++);
          const list = coupons.filter((c) => tabOf(c, today) === tab).sort((a, b) => a.code.localeCompare(b.code));
          return (
            <>
              <div className="mb-4">
                <Segmented label={t('admin.coupons')} value={tab} onChange={setTab} options={(['active', 'expired'] as const).map((x) => ({ value: x, label: `${t(`admin.coupon_${x}`)} · ${counts[x]}` }))} />
              </div>
              <ErrorNote text={act.error} />
              {list.length === 0 ? (
                <Card className="p-8 text-center text-muted">{t('admin.noCoupons')}</Card>
              ) : (
                <Card className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left text-[14px]">
                    <thead className="bg-bg3 text-[12px] text-muted">
                      <tr>
                        <th className="px-5 py-2 font-semibold">{t('web.admin.code')}</th>
                        <th className="py-2 font-semibold">{t('web.admin.offer')}</th>
                        <th className="py-2 font-semibold">{t('web.admin.validity')}</th>
                        <th className="py-2 font-semibold">{t('web.admin.usage')}</th>
                        <th className="px-5 py-2 font-semibold">{t('web.admin.onOff')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {list.map((c) => {
                        const coupon = fromRow(c);
                        const where = c.location_ids?.length ? c.location_ids.map((id) => areas.find((a) => a.id === id)).filter(Boolean).map((a) => areaLabel(a!, 'en')).join(', ') : null;
                        return (
                          <tr key={c.code} className={c.active ? '' : 'text-muted'}>
                            <td className="px-5 py-3">
                              <span className="rounded-md bg-primary50 px-2 py-1 font-bold text-primary">{c.code}</span>
                            </td>
                            <td className="py-3">
                              <span className="block font-bold">{text.title(coupon)}</span>
                              <span className="block max-w-[360px] text-[12px] text-muted">
                                {text.terms(coupon)}
                                {where ? ` · ${where}` : ''}
                              </span>
                            </td>
                            <td className="whitespace-nowrap py-3 text-[13px]">
                              {c.valid_from} → {c.valid_until}
                            </td>
                            <td className="whitespace-nowrap py-3 text-[13px]">{c.total_limit ? t('admin.usedOf', { used: c.used_count, total: c.total_limit }) : t('admin.used', { used: c.used_count })}</td>
                            <td className="px-5 py-3">
                              <Switch checked={c.active} label={c.code} onChange={() => void act.run(() => backend.setCoupon(c.code, !c.active))} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </Card>
              )}
              {creating && <CouponDrawer areas={areas} taken={coupons.map((c) => c.code)} onClose={() => setCreating(false)} />}
            </>
          );
        }}
      </LoadState>
    </>
  );
}

function CouponDrawer({ areas, taken, onClose }: { areas: LocationRow[]; taken: string[]; onClose: () => void }) {
  const { t, lang } = useT();
  const today = todayKey();
  const [code, setCode] = useState('');
  const [kind, setKind] = useState<'percent' | 'flat'>('percent');
  const [value, setValue] = useState('');
  const [max, setMax] = useState('');
  const [from, setFrom] = useState(today);
  const [until, setUntil] = useState(plusDays(today, 30));
  const [sports, setSports] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [perUser, setPerUser] = useState('1');
  const [total, setTotal] = useState('');
  // Extra conditions the database and checkout already understand (PLAY10, EARLY15, DUO40, WEEKEND20 use them).
  const [extra, setExtra] = useState(false);
  const [first, setFirst] = useState('');
  const [days, setDays] = useState<'any' | 'weekdays' | 'weekends'>('any');
  const [windowOn, setWindowOn] = useState(false);
  const [winFrom, setWinFrom] = useState(9);
  const [winTo, setWinTo] = useState(12);
  const [minHours, setMinHours] = useState('');
  const [minCourt, setMinCourt] = useState('');
  const act = useAction();

  const number = Number(value);
  const dup = taken.includes(code);
  const valid = /^[A-Z0-9]{3,20}$/.test(code) && !dup && number > 0 && (kind === 'flat' || number <= 100) && until >= from && (!windowOn || winTo > winFrom);
  const toggle = (list: string[], set: (l: string[]) => void, item: string) => set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  const save = async () => {
    const c: CouponInput = {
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
      first_bookings: Number(first) > 0 ? Number(first) : null,
      days: days === 'any' ? null : days,
      window_from: windowOn ? winFrom : null,
      window_to: windowOn ? winTo : null,
      min_hours: Number(minHours) > 0 ? Number(minHours) : null,
      min_court: Number(minCourt) > 0 ? Number(minCourt) * 100 : null,
    };
    const r = await act.run(() => backend.addCoupon(c).then(() => true));
    if (r) onClose();
  };

  return (
    <Drawer
      title={t('admin.createCoupon')}
      sub={t('web.admin.couponSub')}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={onClose}>
            {t('web.common.cancel')}
          </Button>
          <Button className="flex-1" disabled={!valid || act.busy} onClick={() => void save()}>
            {t('admin.createCoupon')}
          </Button>
        </>
      }
    >
      <Labeled label={t('admin.couponCode')} hint={dup ? undefined : t('web.admin.codeHint')}>
        {(id) => <input id={id} value={code} maxLength={20} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} className={`${inputClass(dup)} font-bold tracking-wider`} placeholder="NEWYEAR15" />}
      </Labeled>
      {dup && <p className="-mt-2 text-[13px] text-error">{t('web.admin.codeTaken')}</p>}
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.discountType')}</p>
        <Segmented label={t('admin.discountType')} value={kind} onChange={setKind} options={[{ value: 'percent', label: t('admin.percentage') }, { value: 'flat', label: t('admin.flat') }]} />
      </div>
      <div className="flex gap-3">
        <Labeled label={kind === 'percent' ? t('admin.discountPct') : t('admin.discountFlat')}>
          {(id) => <input id={id} inputMode="numeric" value={value} maxLength={kind === 'percent' ? 3 : 5} onChange={(e) => setValue(digits(e.target.value))} className={inputClass(kind === 'percent' && number > 100)} />}
        </Labeled>
        {kind === 'percent' && <Labeled label={t('admin.maxDiscount')}>{(id) => <input id={id} inputMode="numeric" value={max} maxLength={5} onChange={(e) => setMax(digits(e.target.value))} className={inputClass(false)} />}</Labeled>}
      </div>
      <div className="flex gap-3">
        <Labeled label={t('admin.validFrom')}>{(id) => <input id={id} type="date" min={today} value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} className={inputClass(false)} />}</Labeled>
        <Labeled label={t('admin.validUntil')}>{(id) => <input id={id} type="date" min={from} value={until} onChange={(e) => e.target.value && setUntil(e.target.value)} className={inputClass(until < from)} />}</Labeled>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.appliesTo')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip selected={sports.length === 0} onClick={() => setSports([])}>
            {t('admin.allSports')}
          </Chip>
          {SPORT_CODES.map((s) => (
            <Chip key={s} selected={sports.includes(s)} onClick={() => toggle(sports, setSports, s)}>
              {t(`sports.${s}`)}
            </Chip>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.locations')}</p>
        <div className="flex flex-wrap gap-2">
          <Chip selected={locations.length === 0} onClick={() => setLocations([])}>
            {t('admin.allLocations')}
          </Chip>
          {areas.map((a) => (
            <Chip key={a.id} selected={locations.includes(a.id)} onClick={() => toggle(locations, setLocations, a.id)}>
              {areaLabel(a, lang)}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex gap-3">
        <Labeled label={t('admin.perPlayerUses')}>{(id) => <input id={id} inputMode="numeric" value={perUser} maxLength={3} onChange={(e) => setPerUser(digits(e.target.value))} className={inputClass(false)} />}</Labeled>
        <Labeled label={t('admin.totalUses')} hint={t('web.admin.blankNoLimit')}>
          {(id) => <input id={id} inputMode="numeric" value={total} maxLength={6} onChange={(e) => setTotal(digits(e.target.value))} className={inputClass(false)} />}
        </Labeled>
      </div>
      <button type="button" aria-expanded={extra} onClick={() => setExtra(!extra)} className="flex items-center gap-2 text-left text-[14px] font-bold text-primary">
        <Icon name="down" size={16} className={extra ? 'rotate-180' : ''} /> {t('web.admin.moreConditions')}
      </button>
      {extra && (
        <div className="flex flex-col gap-4 rounded-xl border border-line p-4">
          <Labeled label={t('web.admin.firstBookings')} hint={t('web.admin.blankNoLimit')}>
            {(id) => <input id={id} inputMode="numeric" value={first} maxLength={2} onChange={(e) => setFirst(digits(e.target.value))} className={`${inputClass(false)} w-32`} />}
          </Labeled>
          <div>
            <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.days')}</p>
            <Segmented label={t('admin.days')} value={days} onChange={setDays} options={(['any', 'weekdays', 'weekends'] as const).map((d) => ({ value: d, label: t(`web.admin.days_${d}`) }))} />
          </div>
          <label className="flex items-center gap-3 text-[14px] font-semibold">
            <Switch checked={windowOn} label={t('web.admin.timeWindow')} onChange={() => setWindowOn(!windowOn)} /> {t('web.admin.timeWindow')}
          </label>
          {windowOn && (
            <div className="flex gap-3">
              <Labeled label={t('admin.from')}>{(id) => <HourSelect id={id} value={winFrom} onChange={setWinFrom} from={5} to={23} />}</Labeled>
              <Labeled label={t('admin.to')}>{(id) => <HourSelect id={id} value={winTo} onChange={setWinTo} from={6} to={24} />}</Labeled>
            </div>
          )}
          <div className="flex gap-3">
            <Labeled label={t('web.admin.minHours')}>{(id) => <input id={id} inputMode="numeric" value={minHours} maxLength={1} onChange={(e) => setMinHours(digits(e.target.value))} className={inputClass(false)} />}</Labeled>
            <Labeled label={t('web.admin.minCourt')}>{(id) => <input id={id} inputMode="numeric" value={minCourt} maxLength={5} onChange={(e) => setMinCourt(digits(e.target.value))} className={inputClass(false)} />}</Labeled>
          </div>
        </div>
      )}
      <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
    </Drawer>
  );
}
