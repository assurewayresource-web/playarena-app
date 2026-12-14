import { Fragment, createElement, type ReactNode } from 'react';

import type { Language } from '@/lib/profile';
import { useSettings } from '@/stores/settings';

import appEn from './app.en.json';
import appTa from './app.ta.json';
import webEn from './web.en.json';
import webTa from './web.ta.json';

/**
 * Text for the website. `app.*.json` are copies of mobile/src/i18n/{en,ta}.json so both products use the
 * same wording; `web.*.json` holds website-only text under the `web.` prefix.
 * Same format as the app (i18next): {{var}} interpolation and `_one` / `_other` plural keys.
 */
type Dict = { [key: string]: string | Dict };

const DICTS: Record<Language, Dict> = {
  en: { ...appEn, web: webEn },
  ta: { ...appTa, web: webTa },
};

export type Vars = Record<string, string | number>;

function lookup(dict: Dict, key: string): string | undefined {
  let node: string | Dict | undefined = dict;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = node[part];
  }
  return typeof node === 'string' ? node : undefined;
}

const plurals: Record<Language, Intl.PluralRules> = {
  en: new Intl.PluralRules('en'),
  ta: new Intl.PluralRules('ta'),
};

export function translate(lang: Language, key: string, vars?: Vars): string {
  let text: string | undefined;
  if (vars && typeof vars.count === 'number') {
    const form = plurals[lang].select(vars.count);
    text = lookup(DICTS[lang], `${key}_${form}`) ?? lookup(DICTS[lang], `${key}_other`);
  }
  text ??= lookup(DICTS[lang], key) ?? lookup(DICTS.en, key);
  if (text === undefined) {
    if (process.env.NODE_ENV !== 'production') console.warn(`Missing text: ${key}`);
    return key;
  }
  return vars ? text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(vars[name] ?? '')) : text;
}

/** Turns "<b>bold</b> and <terms>Terms</terms>" into React nodes using `tags` renderers. */
export function richText(text: string, tags: Record<string, (children: string) => ReactNode>): ReactNode {
  const parts: ReactNode[] = [];
  const re = /<(\w+)>(.*?)<\/\1>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    parts.push(text.slice(last, match.index));
    const render = tags[match[1]];
    parts.push(createElement(Fragment, { key: match.index }, render ? render(match[2]) : match[2]));
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}

/** `t('signIn.title')`, `t('web.nav.home')`, `t('venue.badminton', { count: 2 })`. */
export function useT() {
  const lang = useSettings((s) => s.language);
  const t = (key: string, vars?: Vars) => translate(lang, key, vars);
  return { t, lang };
}
