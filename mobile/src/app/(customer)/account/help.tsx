import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isTestBuild } from '@/lib/testBuild';
import { AppText } from '@/components/AppText';
import { SearchField } from '@/components/SearchField';
import { TopBar } from '@/components/TopBar';
import { FAQS } from '@/features/help/faqs';
import { comingSoon } from '@/lib/comingSoon';
import { contactSupport } from '@/lib/links';
import { useInbox, type Ticket } from '@/stores/inbox';
import { useSession } from '@/stores/session';
import { colors, gutter, radius } from '@/theme/tokens';

const NONE: Ticket[] = [];

/** Screen 37 — Help centre. */
export default function Help() {
  const { t } = useTranslation();
  const uid = useSession((s) => s.user?.uid);
  const tickets = useInbox((s) => (uid ? s.tickets[uid] : undefined)) ?? NONE;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>('refunds');
  const q = query.trim().toLowerCase();
  const found = FAQS.filter((k) => !q || `${t(`help.${k}_q`)} ${t(`help.${k}_a`)}`.toLowerCase().includes(q));
  // Without a server a ticket can't reach anyone, so release builds don't offer to raise one.
  const raise = () => (isTestBuild ? router.push('/account/ticket') : comingSoon());

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <TopBar title={t('help.title')} />
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <SearchField value={query} onChangeText={setQuery} placeholder={t('help.search')} clearLabel={t('location.clearSearch')} />
        <View style={styles.actions}>
          <Action icon="phone" label={t('help.call')} onPress={() => contactSupport('call')} />
          <Action icon="message-square" label={t('help.whatsapp')} onPress={() => contactSupport('whatsapp')} />
          <Action icon="file-text" label={t('help.raise')} onPress={raise} />
        </View>

        <AppText variant="body" weight="bold" color={colors.muted} accessibilityRole="header">
          {t('help.faqs')}
        </AppText>
        <View style={styles.card}>
          {found.length === 0 ? (
            <AppText variant="body" color={colors.muted} style={styles.faq}>
              {t('help.noResults')}
            </AppText>
          ) : null}
          {found.map((k) => (
            <Pressable
              key={k}
              onPress={() => setOpen(open === k ? null : k)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open === k }}
              style={styles.faq}
            >
              <View style={styles.question}>
                <AppText variant="bodyLg" weight="semibold" style={styles.flex}>
                  {t(`help.${k}_q`)}
                </AppText>
                <Feather name={open === k ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted2} />
              </View>
              {open === k ? (
                <AppText variant="body" color={colors.muted} style={styles.answer}>
                  {t(`help.${k}_a`)}
                </AppText>
              ) : null}
            </Pressable>
          ))}
        </View>

        {tickets.length > 0 ? (
          <>
            <AppText variant="body" weight="bold" color={colors.muted} accessibilityRole="header">
              {t('help.tickets')}
            </AppText>
            {tickets.slice(0, 5).map((ticket) => (
              <View key={ticket.code} style={[styles.card, styles.ticket]}>
                <View style={styles.flex}>
                  <AppText variant="bodyLg" weight="bold">
                    #{ticket.code} · {t(`help.topic_${ticket.topic}`)}
                  </AppText>
                  <AppText variant="body" color={colors.muted} numberOfLines={2}>
                    {ticket.message}
                  </AppText>
                  {ticket.reply ? (
                    <AppText variant="body" weight="semibold" color={colors.ink} style={styles.reply}>
                      {t('help.replyFrom')} {ticket.reply}
                    </AppText>
                  ) : null}
                </View>
                <View style={styles.pill}>
                  <AppText variant="caption" weight="semibold" color={ticket.status ? colors.primary : colors.warning}>
                    {ticket.status ? t(`help.status_${ticket.status}`) : t('help.notSent')}
                  </AppText>
                </View>
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function Action({ icon, label, onPress }: { icon: ComponentProps<typeof Feather>['name']; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.action}>
      <Feather name={icon} size={22} color={colors.primary} />
      <AppText variant="body" weight="bold" align="center">
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  reply: { marginTop: 6 },
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: gutter, gap: 14 },
  actions: { flexDirection: 'row', gap: 12 },
  action: { flex: 1, alignItems: 'center', gap: 10, paddingVertical: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  card: { paddingHorizontal: 18, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line },
  faq: { paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  question: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  answer: { marginTop: 10 },
  ticket: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.warningBg },
});
