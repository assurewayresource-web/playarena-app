import { Alert, Linking } from 'react-native';

import i18n from '@/i18n';

/** Published pages and the support line. Unset until the owner provides them, so nothing points at a guess. */
const LINKS = {
  terms: process.env.EXPO_PUBLIC_TERMS_URL,
  privacy: process.env.EXPO_PUBLIC_PRIVACY_URL,
  phone: process.env.EXPO_PUBLIC_SUPPORT_PHONE,
};

export function openPage(page: 'terms' | 'privacy') {
  const url = LINKS[page];
  if (url) void Linking.openURL(url);
  else Alert.alert(i18n.t(`links.${page}`), i18n.t('links.notPublished'));
}

export function contactSupport(by: 'call' | 'whatsapp') {
  const phone = LINKS.phone;
  if (!phone) return Alert.alert(i18n.t('links.support'), i18n.t('links.noPhone'));
  void Linking.openURL(by === 'call' ? `tel:${phone}` : `https://wa.me/${phone.replace(/\D/g, '')}`);
}
