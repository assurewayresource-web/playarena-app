'use client';

import { useState } from 'react';

import { useT } from '@/i18n';
import { backend } from '@/lib/backend';
import type { PriceRuleRow, VenueRow, VenueSportRow } from '@/lib/backend/types';
import { formatRupees } from '@/lib/booking/pricing';
import { isoWeekday, ruleAt } from '@/lib/booking/priceRules';
import { parseDateKey } from '@/lib/booking/useHold';
import { shortDate } from '@/lib/dates';
import { formatHour } from '@/lib/format';

import { Icon } from '../../Icon';
import { inputClass, Modal } from '../../Overlay';
import { Photo } from '../../Photo';
import { Button, Card, Switch } from '../../ui';
import { AdminTitle, DayPicker, ErrorNote, HourSelect, Labeled, LoadState, Panel, plusDays, SearchInput, todayKey, useAction, useAdminData } from '../kit';
import { hourOf, venueImage, venueLabel } from '../shared';

const digits = (v: string) => v.replace(/\D/g, '');
const asRule = (r: PriceRuleRow) => ({ days: r.days, from: r.start_hour, to: r.end_hour, price: r.price, priority: r.priority, label: r.label });

/** Web page 33 — Pricing (app screen 45): base price, time-based price rules (top rule wins), and what players will pay. */
export function PricingPage() {
  const { t, lang } = useT();
  const data = useAdminData(() => backend.adminVenues(), []);
  const [pick, setPick] = useState<string | null>(null);
  const [text, setText] = useState('');

  return (
    <LoadState loaded={data}>
      {() => {
        const venues = data.data!;
        const options = venues.flatMap((v) => v.venue_sports.map((s) => ({ key: `${v.id}|${s.id}`, venue: v, sport: s })));
        const chosen = options.find((o) => o.key === pick) ?? options[0];
        // Every typed word must match the venue or the sport ("complex badminton" finds Ambattur Sports Complex · Badminton).
        const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const shown = options.filter((o) => {
          const hay = `${o.venue.name_en} ${o.venue.name_ta} ${t(`sports.${o.sport.sport_code}`)} ${o.sport.sport_code}`.toLowerCase();
          return words.every((w) => hay.includes(w));
        });
        return (
          <>
            <AdminTitle title={t('admin.pricing')} sub={t('admin.pricingHint')} />
            {options.length > 0 && (
              // Same as the app: venue photo banners with a search; pick the venue · sport to price.
              <div className="mb-5">
                <div className="mb-3 max-w-sm">
                  <SearchInput value={text} onChange={setText} placeholder={t('admin.searchPricing')} />
                </div>
                <div className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
                  {shown.map((o) => {
                    const on = o.key === chosen.key;
                    return (
                      <button
                        key={o.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setPick(o.key)}
                        className={`group relative flex h-24 w-52 shrink-0 snap-start items-end overflow-hidden rounded-xl text-left ring-offset-2 transition ${on ? 'ring-3 ring-primary' : 'opacity-85 hover:opacity-100'}`}
                      >
                        <Photo src={venueImage(o.venue.id, o.sport.sport_code, o.venue.photo_urls)} alt="" fill sizes="208px" className="object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.04]" />
                        <span className="absolute inset-0 bg-gradient-to-b from-ink/10 to-ink/85" aria-hidden />
                        <span className="relative px-3 pb-2 text-white">
                          <span className="block truncate text-[14px] font-bold">{venueLabel(o.venue, lang)}</span>
                          <span className="block text-[12px] opacity-90">{t(`sports.${o.sport.sport_code}`)}</span>
                        </span>
                      </button>
                    );
                  })}
                  {shown.length === 0 && <p className="py-6 text-[14px] text-muted">{t('search.noResults')}</p>}
                </div>
              </div>
            )}
            {chosen ? <SportPricing key={chosen.key} venue={chosen.venue} sport={chosen.sport} /> : <Card className="p-8 text-center text-muted">{t('web.admin.noSportsAnywhere')}</Card>}
          </>
        );
      }}
    </LoadState>
  );
}

function SportPricing({ venue, sport }: { venue: VenueRow; sport: VenueSportRow }) {
  const { t, lang } = useT();
  const [price, setPrice] = useState(String(sport.base_price / 100));
  const [adding, setAdding] = useState(false);
  const [day, setDay] = useState(todayKey());
  const act = useAction();
  const rules = [...sport.price_rules].sort((a, b) => b.priority - a.priority);
  const live = rules.filter((r) => r.active).map(asRule);
  const hours = Array.from({ length: hourOf(venue.closes_at) - hourOf(venue.opens_at) }, (_, i) => hourOf(venue.opens_at) + i);
  const weekday = isoWeekday(day);

  const daysText = (d: number[]) =>
    d.length === 7 ? t('web.admin.everyDay') : d.join() === '1,2,3,4,5' ? t('web.admin.monFri') : d.join() === '6,7' ? t('web.admin.satSun') : d.map((x) => t(`admin.day_${x}`)).join(', ');

  /** Moves a rule up or down by swapping priorities with its neighbour. */
  const move = (i: number, dir: -1 | 1) => {
    const a = rules[i];
    const b = rules[i + dir];
    if (!a || !b) return;
    const next = a.priority === b.priority ? a.priority - dir : b.priority;
    void act.run(async () => {
      await backend.setPriceRule(a.id, { priority: next });
      await backend.setPriceRule(b.id, { priority: a.priority });
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
      <div className="flex min-w-0 flex-col gap-5">
        <Card className="flex flex-wrap items-end gap-4 p-5">
          <div className="min-w-0 flex-1">
            <Labeled label={t('web.admin.basePerHour')} hint={t('web.admin.gstHint')}>
              {(id) => (
                <div className="relative w-44">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold">₹</span>
                  <input id={id} inputMode="numeric" value={price} maxLength={5} onChange={(e) => setPrice(digits(e.target.value))} className={`${inputClass(false)} pl-8 font-bold`} />
                </div>
              )}
            </Labeled>
          </div>
          <Button disabled={act.busy || !(Number(price) > 0) || Number(price) * 100 === sport.base_price} onClick={() => void act.run(() => backend.savePrice(sport.id, Number(price) * 100))}>
            {t('web.admin.save')}
          </Button>
        </Card>
        <Panel
          title={t('admin.priceRules')}
          sub={t('web.admin.rulesSub')}
          actions={
            <Button size="sm" onClick={() => setAdding(true)}>
              <Icon name="plus" size={16} /> {t('admin.addRule')}
            </Button>
          }
        >
          {rules.length === 0 ? (
            <p className="text-[14px] text-muted">{t('admin.noRules')}</p>
          ) : (
            <div className="-mx-5 overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[14px]">
                <thead className="bg-bg3 text-[12px] text-muted">
                  <tr>
                    <th className="w-16 px-5 py-2 font-semibold">
                      <span className="sr-only">{t('web.admin.order')}</span>
                    </th>
                    <th className="py-2 font-semibold">{t('admin.ruleName')}</th>
                    <th className="py-2 font-semibold">{t('admin.days')}</th>
                    <th className="py-2 font-semibold">{t('web.admin.time')}</th>
                    <th className="py-2 font-semibold">{t('web.admin.price')}</th>
                    <th className="py-2 font-semibold">{t('admin.status')}</th>
                    <th className="px-5 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rules.map((r, i) => (
                    <tr key={r.id} className={r.active ? '' : 'text-muted'}>
                      <td className="px-5 py-2">
                        <span className="flex flex-col">
                          <button type="button" disabled={i === 0 || act.busy} onClick={() => move(i, -1)} aria-label={t('web.admin.moveUp', { name: r.label })} className="rounded text-muted hover:text-ink disabled:opacity-30">
                            <Icon name="down" size={16} className="rotate-180" />
                          </button>
                          <button type="button" disabled={i === rules.length - 1 || act.busy} onClick={() => move(i, 1)} aria-label={t('web.admin.moveDown', { name: r.label })} className="rounded text-muted hover:text-ink disabled:opacity-30">
                            <Icon name="down" size={16} />
                          </button>
                        </span>
                      </td>
                      <td className="py-3 font-bold">{r.label}</td>
                      <td className="py-3">{daysText(r.days)}</td>
                      <td className="whitespace-nowrap py-3">
                        {formatHour(r.start_hour)} – {formatHour(r.end_hour)}
                      </td>
                      <td className="py-3 font-bold">{formatRupees(r.price)}</td>
                      <td className="py-3">
                        <Switch checked={r.active} label={r.label} onChange={() => void act.run(() => backend.setPriceRule(r.id, { active: !r.active }))} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => window.confirm(`${t('admin.removeRule')}: ${r.label}?`) && void act.run(() => backend.deletePriceRule(r.id))}
                          aria-label={`${t('admin.removeRule')} ${r.label}`}
                          className="rounded p-1 text-error hover:bg-error-bg"
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
        </Panel>
      </div>
      <Panel
        title={t('web.admin.pricePreview')}
        actions={
          <select aria-label={t('admin.date')} value={day} onChange={(e) => setDay(e.target.value)} className="h-9 rounded-full border border-line2 bg-white px-3 text-[13px] font-semibold">
            {Array.from({ length: 14 }, (_, i) => plusDays(todayKey(), i)).map((d) => (
              <option key={d} value={d}>
                {shortDate(parseDateKey(d), t, lang)}
              </option>
            ))}
          </select>
        }
      >
        <ul className="flex flex-col gap-1">
          {hours.map((h) => {
            const rule = ruleAt(live, weekday, h);
            return (
              <li key={h} className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-[13px] ${rule ? 'bg-primary50 font-semibold text-primary' : 'text-ink2'}`}>
                <span className="font-semibold text-ink">{formatHour(h)}</span>
                <span>
                  {formatRupees(rule ? rule.price : sport.base_price)}
                  {rule ? ` · ${rule.label}` : ''}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[12px] text-muted">{t('web.admin.previewNote')}</p>
      </Panel>
      {adding && <RuleModal sport={sport} venue={venue} top={Math.max(0, ...rules.map((r) => r.priority)) + 1} onClose={() => setAdding(false)} />}
    </div>
  );
}

function RuleModal({ sport, venue, top, onClose }: { sport: VenueSportRow; venue: VenueRow; top: number; onClose: () => void }) {
  const { t } = useT();
  const [label, setLabel] = useState('');
  const [days, setDays] = useState([6, 7]);
  const [from, setFrom] = useState(Math.max(17, hourOf(venue.opens_at)));
  const [to, setTo] = useState(hourOf(venue.closes_at));
  const [price, setPrice] = useState('');
  const act = useAction();
  const valid = label.trim().length > 1 && days.length > 0 && to > from && Number(price) > 0;
  const save = async () => {
    const r = await act.run(() => backend.addPriceRule({ venue_sport_id: sport.id, label: label.trim(), days, start_hour: from, end_hour: to, price: Number(price) * 100, active: true, priority: top }).then(() => true));
    if (r) onClose();
  };
  return (
    <Modal title={t('admin.addRule')} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Labeled label={t('admin.ruleName')}>{(id) => <input id={id} value={label} maxLength={40} placeholder={t('web.admin.ruleExample')} onChange={(e) => setLabel(e.target.value)} className={inputClass(false)} />}</Labeled>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink2">{t('admin.days')}</p>
          <DayPicker value={days} onChange={setDays} />
        </div>
        <div className="flex gap-3">
          <Labeled label={t('admin.from')}>{(id) => <HourSelect id={id} value={from} onChange={setFrom} from={hourOf(venue.opens_at)} to={hourOf(venue.closes_at) - 1} />}</Labeled>
          <Labeled label={t('admin.to')}>{(id) => <HourSelect id={id} value={to} onChange={setTo} from={hourOf(venue.opens_at) + 1} to={hourOf(venue.closes_at)} />}</Labeled>
        </div>
        {to <= from && <p className="-mt-2 text-[13px] text-error">{t('web.admin.toAfterFrom')}</p>}
        <Labeled label={t('admin.rulePrice')} hint={t('web.admin.gstHint')}>
          {(id) => <input id={id} inputMode="numeric" value={price} maxLength={5} onChange={(e) => setPrice(digits(e.target.value))} className={`${inputClass(false)} w-40`} />}
        </Labeled>
        <p className="text-[13px] text-muted">{t('admin.priceRulesHint')}</p>
        <ErrorNote text={act.error && `${t('admin.saveFailed')}: ${act.error}`} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" className="sm:flex-1" onClick={onClose}>
            {t('web.common.cancel')}
          </Button>
          <Button className="sm:flex-1" disabled={!valid || act.busy} onClick={() => void save()}>
            {t('admin.saveRule')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
