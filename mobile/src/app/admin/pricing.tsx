import Feather from '@expo/vector-icons/Feather';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { SearchField } from '@/components/SearchField';
import { SPORT_ICONS } from '@/components/SportChip';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useVenues, type AdminSport, type AdminVenue } from '@/features/admin/api';
import { AdminPage, adminStyles, Badge, Label, Loading, Stepper, showFailure } from '@/features/admin/ui';
import { priceAt } from '@/features/booking/priceRules';
import { formatRupees } from '@/features/booking/pricing';
import { getVenue, type ImageSource } from '@/features/venues/catalog';
import { formatHour } from '@/lib/format';
import { colors, radius } from '@/theme/tokens';

const SAMPLE_COVER: ImageSource = require('../../../assets/images/sports/badminton-hall.jpg');

/** A venue photo with a dark fade at the bottom, so white text on top stays readable. */
function Photo({ image, id }: { image: ImageSource; id: string }) {
  return (
    <>
      <Image source={image} style={StyleSheet.absoluteFill} contentFit="cover" />
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.1" stopColor={colors.ink} stopOpacity={0.15} />
              <Stop offset="1" stopColor={colors.ink} stopOpacity={0.85} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
    </>
  );
}

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
const PREVIEW_HOURS = [9, 12, 15, 18, 21];
const digits = (v: string) => v.replace(/\D/g, '');

/** Screen 45 — Pricing. Without `sportId` it first asks which sport. */
export default function Pricing() {
  const { sportId } = useLocalSearchParams<{ sportId?: string }>();
  const { t, i18n } = useTranslation();
  const venues = useVenues();
  const [text, setText] = useState('');
  const needle = text.trim().toLowerCase();
  const found = venues.data?.flatMap((v) => v.venue_sports.map((s) => ({ v, s }))).find(({ s }) => String(s.id) === sportId);

  if (found) return <Form venue={found.v} sport={found.s} />;
  return (
    <AdminPage title={t('admin.pricing')}>
      {!venues.data ? (
        <Loading error={venues.error} retry={() => void venues.refetch()} />
      ) : (
        <>
          <SearchField value={text} onChangeText={setText} placeholder={t('admin.searchPricing')} clearLabel={t('common.close')} autoCorrect={false} />
          <AppText variant="body" color={colors.muted}>
            {t('admin.pricingHint')}
          </AppText>
          {venues.data
            .filter((v) => v.venue_sports.length > 0)
            .filter((v) => !needle || `${v.name_en} ${v.name_ta} ${v.venue_sports.map((x) => t(`sports.${x.sport_code}`)).join(' ')}`.toLowerCase().includes(needle))
            .map((v) => (
              <View key={v.id} style={[adminStyles.card, styles.venue]}>
                <View style={styles.banner}>
                  <Photo image={v.photo_urls?.[0] ? { uri: v.photo_urls[0] } : (getVenue(v.id)?.cover ?? SAMPLE_COVER)} id={`priceBanner${v.id}`} />
                  <View style={styles.badge}>
                    <Badge tone={v.status === 'active' ? 'success' : 'plain'} label={t(`admin.status_${v.status}`)} />
                  </View>
                  <AppText variant="heading" weight="bold" color={colors.white} numberOfLines={2} style={styles.bannerTitle}>
                    {i18n.language === 'ta' ? v.name_ta : v.name_en}
                  </AppText>
                </View>
                {v.venue_sports.map((s) => {
                  const timed = (s.price_rules ?? []).filter((r) => r.active).length;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => router.setParams({ sportId: String(s.id) })}
                      accessibilityRole="button"
                      accessibilityLabel={`${t(`sports.${s.sport_code}`)}, ${t('admin.perHour', { price: formatRupees(s.base_price) })}`}
                      style={[adminStyles.row, styles.sportRow]}
                    >
                      <View style={styles.icon}>
                        <MaterialCommunityIcons name={SPORT_ICONS[s.sport_code]} size={22} color={colors.primary} />
                      </View>
                      <View style={adminStyles.flex}>
                        <AppText variant="bodyLg" weight="semibold">
                          {t(`sports.${s.sport_code}`)}
                        </AppText>
                        <AppText variant="caption" color={timed ? colors.primary : colors.muted2}>
                          {timed ? t('admin.timedRules', { count: timed }) : t('admin.flatRate')}
                        </AppText>
                      </View>
                      <AppText variant="bodyLg" weight="bold" color={colors.ink}>
                        {t('admin.perHour', { price: formatRupees(s.base_price) })}
                      </AppText>
                      <Feather name="chevron-right" size={18} color={colors.muted2} />
                    </Pressable>
                  );
                })}
              </View>
            ))}
        </>
      )}
    </AdminPage>
  );
}

function Form({ venue, sport }: { venue: AdminVenue; sport: AdminSport }) {
  const { t, i18n } = useTranslation();
  const { savePrice, addPriceRule, setPriceRule, deletePriceRule } = useAdminWrites();
  const failed = showFailure(t('admin.saveFailed'));
  const rules = [...(sport.price_rules ?? [])].sort((a, b) => b.priority - a.priority);
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState(String(sport.base_price / 100));
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [from, setFrom] = useState(9);
  const [to, setTo] = useState(12);
  const [rulePrice, setRulePrice] = useState('');
  const [previewDay, setPreviewDay] = useState(6);
  const [busy, setBusy] = useState(false);
  const changed = Number(price) > 0 && Number(price) * 100 !== sport.base_price;

  const asRule = (r: (typeof rules)[number]) => ({ days: r.days, from: r.start_hour, to: r.end_hour, price: r.price, priority: r.priority });
  const active = rules.filter((r) => r.active).map(asRule);
  const preview = PREVIEW_HOURS.map((h) => priceAt(sport.base_price, active, previewDay, h));
  const top = Math.max(...preview, sport.base_price);

  const saveRule = () => {
    setBusy(true);
    // The newest rule is on top by default (§6.1).
    addPriceRule({ venue_sport_id: sport.id, label: label.trim(), days, start_hour: from, end_hour: to, price: Number(rulePrice) * 100, active: true, priority: Math.max(0, ...rules.map((r) => r.priority)) + 1 }).then(
      () => {
        setAdding(false);
        setLabel('');
        setRulePrice('');
      },
      failed,
    ).finally(() => setBusy(false));
  };
  const dayText = (d: number[]) => (d.length === 7 ? t('admin.daily') : d.map((x) => t(`admin.day_${x as 1}`)).join(', '));

  return (
    <AdminPage
      title={t('admin.pricing')}
      subtitle={`${t(`sports.${sport.sport_code}`)} · ${i18n.language === 'ta' ? venue.name_ta : venue.name_en}`}
      footer={
        <Button
          label={t('admin.saveChanges')}
          disabled={!changed}
          loading={busy}
          onPress={() => {
            setBusy(true);
            savePrice(sport.id, Number(price) * 100).then(() => setEditing(false), failed).finally(() => setBusy(false));
          }}
        />
      }
    >
      <View style={styles.hero}>
        <View style={adminStyles.row}>
          <View style={styles.heroIcon}>
            <MaterialCommunityIcons name={SPORT_ICONS[sport.sport_code]} size={24} color={colors.white} />
          </View>
          <View style={adminStyles.flex}>
            <AppText variant="caption" weight="semibold" color={colors.primary200}>
              {t('admin.basePriceLabel').toUpperCase()}
            </AppText>
            {editing ? null : (
              <AppText variant="sheetTitle" color={colors.white}>
                {t('admin.perHour', { price: formatRupees(sport.base_price) })}
              </AppText>
            )}
          </View>
          {!editing ? (
            <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel={t('account.edit')} style={styles.heroEdit}>
              <Feather name="edit-2" size={16} color={colors.white} />
              <AppText variant="body" weight="bold" color={colors.white}>
                {t('account.edit')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {editing ? <TextField label={t('admin.basePrice')} value={price} onChangeText={(v) => setPrice(digits(v))} keyboardType="number-pad" maxLength={5} /> : null}
        <AppText variant="caption" color={colors.primary200}>
          {t('admin.gst')}: {t('admin.gstExcluded')}
        </AppText>
      </View>

      <View style={[adminStyles.row, styles.sectionHead]}>
        <View style={adminStyles.flex}>
          <AppText variant="heading" weight="bold">
            {t('admin.priceRules')}
          </AppText>
          <AppText variant="caption" color={colors.muted}>
            {t('admin.priceRulesHint')}
          </AppText>
        </View>
        <Chip role="button" label={adding ? t('common.close') : `+ ${t('admin.addRule')}`} selected={adding} onPress={() => setAdding(!adding)} />
      </View>

      {adding ? (
        <View style={adminStyles.card}>
          <TextField label={t('admin.ruleName')} value={label} onChangeText={setLabel} maxLength={60} />
          <Label>{t('admin.days')}</Label>
          <View style={adminStyles.wrap}>
            {DAYS.map((d) => (
              <Chip key={d} role="button" label={t(`admin.day_${d}`)} selected={days.includes(d)} onPress={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort())} />
            ))}
          </View>
          <View style={adminStyles.row}>
            <Stepper label={t('admin.from')} value={formatHour(from)} onMinus={() => setFrom(Math.max(0, from - 1))} onPlus={() => setFrom(Math.min(to - 1, from + 1))} />
            <Stepper label={t('admin.to')} value={formatHour(to)} onMinus={() => setTo(Math.max(from + 1, to - 1))} onPlus={() => setTo(Math.min(24, to + 1))} />
          </View>
          <TextField label={t('admin.rulePrice')} value={rulePrice} onChangeText={(v) => setRulePrice(digits(v))} keyboardType="number-pad" maxLength={5} />
          <Button label={t('admin.saveRule')} onPress={saveRule} disabled={!label.trim() || !days.length || !Number(rulePrice)} loading={busy} />
        </View>
      ) : null}

      {rules.length === 0 && !adding ? (
        <AppText variant="body" color={colors.muted} style={styles.none}>
          {t('admin.noRules')}
        </AppText>
      ) : null}
      {rules.map((r) => {
        const pct = Math.round(((r.price - sport.base_price) / sport.base_price) * 100);
        return (
          <View key={r.id} style={[adminStyles.card, adminStyles.row, styles.rule, { borderLeftColor: pct > 0 ? colors.warning : colors.success, opacity: r.active ? 1 : 0.55 }]}>
            <View style={adminStyles.flex}>
              <AppText variant="bodyLg" weight="bold">
                {r.label}
              </AppText>
              <AppText variant="body" color={colors.muted}>
                {dayText(r.days)} · {formatHour(r.start_hour)} – {formatHour(r.end_hour)}
              </AppText>
              <Pressable onPress={() => void deletePriceRule(r.id).catch(failed)} accessibilityRole="button" hitSlop={8}>
                <AppText variant="caption" weight="bold" color={colors.error}>
                  {t('admin.removeRule')}
                </AppText>
              </Pressable>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <AppText variant="bodyLg" weight="bold">
                {formatRupees(r.price)}
              </AppText>
              <Badge tone={pct > 0 ? 'warning' : 'success'} label={`${pct > 0 ? '+' : ''}${pct}%`} />
            </View>
            <Switch value={r.active} onValueChange={(on) => void setPriceRule(r.id, { active: on }).catch(failed)} accessibilityLabel={r.label} trackColor={{ false: colors.line2, true: colors.primary }} thumbColor={colors.white} />
          </View>
        );
      })}

      <AppText variant="heading" weight="bold" style={styles.previewHead}>
        {t('admin.previewTitle')}
      </AppText>
      <View style={adminStyles.card}>
        <AppText variant="body" weight="bold">
          {t('admin.preview', { day: t(`admin.dayFull_${previewDay as 1}`) })}
        </AppText>
        <View style={adminStyles.wrap}>
          {DAYS.map((d) => (
            <Chip key={d} label={t(`admin.day_${d}`)} selected={previewDay === d} onPress={() => setPreviewDay(d)} />
          ))}
        </View>
        <View style={styles.bars}>
          {PREVIEW_HOURS.map((h, i) => (
            <View key={h} style={styles.bar}>
              <AppText variant="caption" weight="semibold">
                {formatRupees(preview[i])}
              </AppText>
              <View style={[styles.fill, { height: 12 + (60 * preview[i]) / top, backgroundColor: preview[i] > sport.base_price ? colors.primary : colors.primary200 }]} />
              <AppText variant="caption" color={colors.muted}>
                {formatHour(h)}
              </AppText>
            </View>
          ))}
        </View>
      </View>
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  venue: { padding: 0, gap: 0, overflow: 'hidden' },
  banner: { height: 110, justifyContent: 'flex-end' },
  badge: { position: 'absolute', top: 10, right: 10 },
  bannerTitle: { paddingHorizontal: 16, paddingBottom: 10 },
  sportRow: { paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: colors.line },
  icon: { width: 40, height: 40, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary50 },
  hero: { padding: 18, gap: 12, borderRadius: radius.xl, backgroundColor: colors.primary, overflow: 'hidden' },
  heroIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.2)' },
  heroEdit: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 40, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.2)' },
  sectionHead: { marginTop: 8 },
  rule: { borderLeftWidth: 4 },
  none: { textAlign: 'center', paddingVertical: 8 },
  previewHead: { marginTop: 8 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, minHeight: 110 },
  bar: { flex: 1, alignItems: 'center', gap: 4, justifyContent: 'flex-end' },
  fill: { width: '100%', borderRadius: radius.sm },
});
