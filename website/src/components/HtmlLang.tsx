'use client';

import { useEffect } from 'react';

import { useSettings } from '@/stores/settings';

/** Keeps <html lang> in step with the chosen language (screen readers, Tamil font switch in globals.css). */
export function HtmlLang() {
  const language = useSettings((s) => s.language);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return null;
}
