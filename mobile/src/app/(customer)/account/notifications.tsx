import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { TopBar } from '@/components/TopBar';
import { formatRupees } from '@/features/booking/pricing';
import { shortDate } from '@/features/booking/useHold';
import { describeBooking } from '@/features/booking/view';
import type { FeedCategory, FeedItem, FeedKind } from '@/features/notifications/feed';
import { useFeed } from '@/features/notifications/useFeed';
import { useInbox } from '@/stores/inbox';
import { colors, gutter, radius } from '@/theme/tokens';

const TABS: ('all' | FeedCategory)[] = ['all', 'bookings', 'payments', 'offers'];
const LOOK: Record<FeedKind, { icon: ComponentProps<typeof Feather>['name']; fg: string; bg: string }> = {
  confirmed: { icon: 'check-circle', fg: colors.success, bg: colors.successBg },
  reminder: { icon: 'clock', fg: colors.primary, bg: colors.primary50 },
  refundStarted: { icon: 'rotate-cw', fg: colors.warning, bg: colors.warningBg },
  refundCredited: { icon: 'rotate-cw', fg: colors.success, bg: colors.successBg },
  rate: { icon: 'star', fg: colors.ink, bg: colors.bg2 },
  offer: { icon: 'percent', fg: colors.primary, bg: colors.primary50 },
  venueCancelled: { icon: 'alert-circle', fg: colors.error, bg: colors.errorBg },
  ticketReply: { icon: 'message-circle', fg: colors.primary, bg: colors.primary50 },
};

const clock = (d: Date) => `${((d.getHours() + 11) % 12) + 1}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;

/** Screen 36 — Notifications. */
export default function NotificationList() {
  const { t, i18n } = useTranslation();
  const ta = i18n.language === 'ta';
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  const { uid, bookings, items, unread } = useFeed(now);
  const markRead = useInbox((s) => s.markRead);
  const [tab, setTab] = useState<(typeof TABS)[number]>('all');
  const shown = items.filter((i) => tab === 'all' || i.category === tab);

  const dayLabel = (at: number) => {
    const d = new Date(at);
    const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
    return days <= 0 ? t('sport.today') : days === 1 ? t('rate.yesterday') : shortDate(d, t, ta);
  };
  const groups: { day: string; list: FeedItem[] }[] = [];
  for (const item of shown) {
    const day = dayLabel(item.at);
    const last = groups[groups.length - 1];
    if (last?.day === day) last.list.push(item);
    else groups.push({ day, list: [item] });
  }

  const open = (item: FeedItem) => {
    if (uid) markRead(uid, [item.id]);
    if (item.kind === 'ticketReply') return router.push('/account/help');
    const id = item.bookingId;
    if (!id) return router.push('/explore');
    if (item.kind === 'rate') return router.push({ pathname: '/booking/[id]/rate', params: { id } });
    if (item.kind === 'refundStarted' || item.kind === 'refundCredited' || item.kind === 'venueCancelled') return router.push({ pathname: '/booking/[id]/refund', params: { id } });
    router.push({ pathname: '/booking/[id]', params: { id } });
  };

  const text = (item: FeedItem) => {
    if (item.kind === 'ticketReply') return t('inbox.ticketReplyBody', { code: item.ticketCode });
    const b = bookings.find((x) => x.id === item.bookingId);
    if (!b) return t('inbox.offerBody');
    const d = describeBooking(b, t, ta);
    return t(`inbox.${item.kind}Body`, { title: d.title, date: d.date, range: d.range, id: b.id, amount: formatRupees(b.refund?.amount ?? 0) });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('inbox.title')} action={{ icon: 'settings', label: t('settings.title'), onPress: () => router.push('/account/alerts') }} />
      <View style={styles.tabs}>
        {TABS.map((key) => (
          <Pressable key={key} onPress={() => setTab(key)} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} style={[styles.tab, tab === key && styles.tabOn]}>
            <AppText variant="body" weight="semibold" color={tab === key ? colors.primary : colors.muted}>
              {t(`inbox.tab_${key}`)}
            </AppText>
          </Pressable>
        ))}
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {unread.size > 0 ? (
          <Pressable onPress={() => uid && markRead(uid, [...unread])} accessibilityRole="button" style={styles.markAll} hitSlop={10}>
            <AppText variant="body" weight="bold" color={colors.primary}>
              {t('inbox.markAll')}
            </AppText>
          </Pressable>
        ) : null}
        {groups.length === 0 ? (
          <AppText variant="bodyLg" color={colors.muted} align="center" style={styles.empty}>
            {t('inbox.empty')}
          </AppText>
        ) : null}
        {groups.map((g) => (
          <View key={g.day}>
            <AppText variant="body" weight="bold" color={colors.muted} style={styles.day}>
              {g.day}
            </AppText>
            {g.list.map((item) => {
              const look = LOOK[item.kind];
              const isNew = unread.has(item.id);
              return (
                <Pressable key={item.id} onPress={() => open(item)} accessibilityRole="button" style={styles.row}>
                  <View style={[styles.icon, { backgroundColor: look.bg }]}>
                    <Feather name={look.icon} size={22} color={look.fg} />
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.titleRow}>
                      <AppText variant="bodyLg" weight="bold" style={styles.flex}>
                        {t(`inbox.${item.kind}Title`)}
                      </AppText>
                      <AppText variant="caption" color={colors.muted2}>
                        {clock(new Date(item.at))}
                      </AppText>
                    </View>
                    <AppText variant="body" color={colors.muted}>
                      {text(item)}
                    </AppText>
                  </View>
                  <View style={[styles.dot, !isNew && styles.dotRead]} accessibilityLabel={isNew ? t('inbox.unread') : undefined} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  tabs: { flexDirection: 'row', gap: 22, paddingHorizontal: gutter, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { paddingVertical: 12, borderBottomWidth: 2.5, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: colors.primary },
  content: { padding: gutter, gap: 8 },
  markAll: { alignSelf: 'flex-end' },
  empty: { marginTop: 40 },
  day: { marginTop: 8, marginBottom: 4 },
  row: { flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 50, height: 50, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 8, backgroundColor: colors.primary },
  dotRead: { backgroundColor: 'transparent' },
});
