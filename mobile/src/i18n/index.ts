import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { getLocales } from 'expo-localization';

import en from './en.json';
import ta from './ta.json';

export const LANGUAGES = ['en', 'ta'] as const;
export type Language = (typeof LANGUAGES)[number];

export function deviceLanguage(): Language {
  return getLocales()[0]?.languageCode === 'ta' ? 'ta' : 'en';
}

export const resources = {
  en: { translation: en },
  ta: { translation: ta },
} as const;

// eslint-disable-next-line import/no-named-as-default-member -- documented i18next setup API
i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: 'en', // §10: fall back to English when a Tamil string is missing
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

export default i18n;
