import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Sheet } from '@/components/Sheet';
import { SPORT_ICONS } from '@/components/SportChip';
import { daysUntil, describeBooking } from '@/features/booking/view';
import { RATING_TAGS, useBookings, type RatingTag } from '@/stores/bookings';
import { useSession } from '@/stores/session';
import { colors, radius } from '@/theme/tokens';

/** Screen 32 — Rate your experience. TODO(backend): insert into `ratings` (§7). */
export default function Rate() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useSession((s) => s.user?.uid);
  const booking = useBookings((s) => (uid ? s.byUid[uid]?.find((b) => b.id === id) : undefined));
  const patch = useBookings((s) => s.patch);
  const [stars, setStars] = useState(0);
  const [tags, setTags] = useState<RatingTag[]>([]);
  const [comment, setComment] = useState('');
  if (!uid || !booking) return null;

  const d = describeBooking(booking, t, ta);
  const when = daysUntil(booking, new Date()) === -1 ? t('rate.yesterday') : d.date;
  const submit = () => {
    patch(uid, booking.id, { rating: { stars, tags, comment: comment.trim() } });
    router.back();
  };

  return (
    <Sheet title="">
      <View style={styles.icon}>
        <MaterialCommunityIcons name={SPORT_ICONS[booking.sport]} size={32} color={colors.white} />
      </View>
      <AppText variant="sheetTitle" align="center" accessibilityRole="header">
        {t('rate.title')}
      </AppText>
      <AppText variant="body" color={colors.muted} align="center">
        {d.title} · {when}, {d.range}
      </AppText>

      <View style={styles.stars} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            onPress={() => setStars(n)}
            accessibilityRole="radio"
            accessibilityState={{ checked: stars === n }}
            accessibilityLabel={t('rate.stars', { count: n })}
            hitSlop={6}
          >
            <MaterialCommunityIcons name="star" size={44} color={n <= stars ? colors.accent : colors.disabledBg} />
          </Pressable>
        ))}
      </View>
      <AppText variant="bodyLg" weight="bold" align="center" accessibilityLiveRegion="polite">
        {stars ? t(`rate.word${stars as 1 | 2 | 3 | 4 | 5}`) : t('rate.tap')}
      </AppText>

      <AppText variant="body" weight="bold" color={colors.muted} style={styles.label}>
        {t('rate.wentWell')}
      </AppText>
      <View style={styles.tags}>
        {RATING_TAGS.map((tag) => (
          <Chip
            key={tag}
            role="button"
            label={t(`rate.tag_${tag}`)}
            selected={tags.includes(tag)}
            onPress={() => setTags((cur) => (cur.includes(tag) ? cur.filter((x) => x !== tag) : [...cur, tag]))}
          />
        ))}
      </View>
      <TextInput
        value={comment}
        onChangeText={setComment}
        placeholder={t('rate.comment')}
        placeholderTextColor={colors.muted2}
        accessibilityLabel={t('rate.comment')}
        multiline
        maxLength={500}
        style={styles.input}
      />
      <Button label={t('rate.submit')} onPress={submit} disabled={stars === 0} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  icon: { alignSelf: 'center', width: 70, height: 70, borderRadius: radius.xl, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 18, marginBottom: 6 },
  label: { marginTop: 20, marginBottom: 10 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  input: { minHeight: 100, marginVertical: 16, padding: 16, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line2, color: colors.ink, fontSize: 16, textAlignVertical: 'top' },
});
