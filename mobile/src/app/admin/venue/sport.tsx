import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { TextField } from '@/components/TextField';
import { useAdminWrites, useVenues, type AdminVenue, type SportCode } from '@/features/admin/api';
import { AdminPage, adminStyles, Label, Loading, showFailure } from '@/features/admin/ui';
import { formatRupees } from '@/features/booking/pricing';
import { colors } from '@/theme/tokens';

const CODES: SportCode[] = ['badminton', 'table_tennis', 'chess', 'boxing'];
const digits = (v: string) => v.replace(/\D/g, '');

/** Screen 43 — Add sport (and edit one, from the pencil on screen 42). */
export default function SportForm() {
  const { venueId, code } = useLocalSearchParams<{ venueId: string; code?: SportCode }>();
  const venues = useVenues();
  const venue = venues.data?.find((v) => v.id === venueId);
  const { t } = useTranslation();
  if (!venue)
    return (
      <AdminPage title={t('admin.addSport')}>
        <Loading error={venues.error} retry={() => void venues.refetch()} />
      </AdminPage>
    );
  return <Form venue={venue} editing={code} />;
}

function Form({ venue, editing }: { venue: AdminVenue; editing?: SportCode }) {
  const { t, i18n } = useTranslation();
  const { saveSport } = useAdminWrites();
  const current = venue.venue_sports.find((s) => s.sport_code === editing);
  const taken = venue.venue_sports.map((s) => s.sport_code);
  const [code, setCode] = useState<SportCode | null>(editing ?? CODES.find((c) => !taken.includes(c)) ?? null);
  const [price, setPrice] = useState(current ? String(current.base_price / 100) : '');
  const [players, setPlayers] = useState(String(current?.max_players ?? 2));
  const [age, setAge] = useState(String(current?.min_age ?? 8));
  // One field, in the language the admin uses; the other language's text is left as it was (copied on a new sport).
  const ta = i18n.language === 'ta';
  const [about, setAbout] = useState((ta ? current?.about_ta : current?.about_en) ?? '');
  const [visible, setVisible] = useState(current?.visible ?? true);
  const [removed, setRemoved] = useState<number[]>([]);
  const [added, setAdded] = useState<{ name: string; price: number; perPlayer: boolean }[]>([]);
  const [item, setItem] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [perPlayer, setPerPlayer] = useState(false);
  const [busy, setBusy] = useState(false);
  const valid = !!code && Number(price) > 0 && Number(players) > 0 && Number(players) <= 20;

  const addItem = () => {
    setAdded([...added, { name: item.trim(), price: Number(itemPrice) * 100, perPlayer }]);
    setItem('');
    setItemPrice('');
    setPerPlayer(false);
  };
  const save = () => {
    setBusy(true);
    saveSport(
      { venue_id: venue.id, sport_code: code!, base_price: Number(price) * 100, max_players: Number(players), min_age: Number(age || 0), about_en: ta ? (current?.about_en ?? about.trim()) : about.trim(), about_ta: ta ? about.trim() : current && current.about_ta !== current.about_en ? current.about_ta : about.trim(), visible },
      current?.id,
      added,
      removed,
    ).then(() => router.back(), (e: unknown) => {
      setBusy(false);
      showFailure(t('admin.saveFailed'))(e);
    });
  };

  const items = [
    ...(current?.equipment_items ?? []).filter((e) => !removed.includes(e.id)).map((e) => ({ key: `old${e.id}`, name: e.name_en, price: e.price, remove: () => setRemoved([...removed, e.id]) })),
    ...added.map((e, i) => ({ key: `new${i}`, name: e.name, price: e.price, remove: () => setAdded(added.filter((_, n) => n !== i)) })),
  ];

  return (
    <AdminPage
      title={t(current ? 'admin.editSport' : 'admin.addSport')}
      subtitle={i18n.language === 'ta' ? venue.name_ta : venue.name_en}
      footer={<Button label={t('admin.saveSport')} onPress={save} disabled={!valid} loading={busy} />}
    >
      <Label>{t('admin.sportType')}</Label>
      <View style={adminStyles.wrap}>
        {CODES.filter((c) => (current ? c === editing : !taken.includes(c))).map((c) => (
          <Chip key={c} label={t(`sports.${c}`)} selected={code === c} onPress={() => setCode(c)} />
        ))}
      </View>
      {!code ? (
        <AppText variant="body" color={colors.muted}>
          {t('admin.allSportsAdded')}
        </AppText>
      ) : null}
      <TextField label={t('admin.basePrice')} value={price} onChangeText={(v) => setPrice(digits(v))} keyboardType="number-pad" maxLength={5} />
      <View style={adminStyles.row}>
        <View style={adminStyles.flex}>
          <TextField label={t('admin.maxPlayers')} value={players} onChangeText={(v) => setPlayers(digits(v))} keyboardType="number-pad" maxLength={2} />
        </View>
        <View style={adminStyles.flex}>
          <TextField label={t('admin.minAge')} value={age} onChangeText={(v) => setAge(digits(v))} keyboardType="number-pad" maxLength={2} />
        </View>
      </View>
      <TextField label={t('admin.about')} value={about} onChangeText={setAbout} maxLength={400} />

      <Label>{t('admin.equipment')}</Label>
      <View style={adminStyles.card}>
        {items.map((e) => (
          <View key={e.key} style={adminStyles.row}>
            <AppText variant="bodyLg" weight="semibold" style={adminStyles.flex}>
              {e.name}
            </AppText>
            <AppText variant="bodyLg" weight="bold">
              {formatRupees(e.price)}
            </AppText>
            <Pressable onPress={e.remove} accessibilityRole="button" accessibilityLabel={t('admin.remove', { name: e.name })} hitSlop={10}>
              <Feather name="trash-2" size={18} color={colors.muted2} />
            </Pressable>
          </View>
        ))}
        <TextField label={t('admin.itemName')} value={item} onChangeText={setItem} maxLength={40} />
        <TextField label={t('admin.itemPrice')} value={itemPrice} onChangeText={(v) => setItemPrice(digits(v))} keyboardType="number-pad" maxLength={4} />
        <View style={adminStyles.wrap}>
          <Chip role="button" label={t('admin.perPlayer')} selected={perPlayer} onPress={() => setPerPlayer(!perPlayer)} />
        </View>
        <Button variant="outline" label={`+ ${t('admin.addItem')}`} onPress={addItem} disabled={!item.trim() || !(Number(itemPrice) > 0)} />
      </View>

      <View style={adminStyles.row}>
        <View style={adminStyles.flex}>
          <AppText variant="bodyLg" weight="bold">
            {t('admin.visible')}
          </AppText>
          <AppText variant="body" color={colors.muted}>
            {t('admin.sportVisibleHint')}
          </AppText>
        </View>
        <Switch value={visible} onValueChange={setVisible} accessibilityLabel={t('admin.visible')} trackColor={{ false: colors.line2, true: colors.primary }} thumbColor={colors.white} />
      </View>
    </AdminPage>
  );
}
