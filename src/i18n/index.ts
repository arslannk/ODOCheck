import { getLocales } from 'expo-localization';
import { en, Dict } from './en';
import { ar } from './ar';
import { ur } from './ur';

export type Lang = 'en' | 'ar' | 'ur';
export const LANGS: { code: Lang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'العربية' },
  { code: 'ur', label: 'اردو' },
];
const DICTS: Record<Lang, Dict> = { en, ar, ur };
export type TKey = keyof Dict;

export function deviceLang(): Lang {
  try {
    const code = getLocales()[0]?.languageCode;
    if (code === 'ar' || code === 'ur') return code;
  } catch {
    /* ignore */
  }
  return 'en';
}

export function makeT(lang: Lang) {
  const d = DICTS[lang];
  return (key: TKey | string, params?: Record<string, string | number>) => {
    let s = (d as Record<string, string>)[key] ?? (en as Record<string, string>)[key] ?? String(key);
    if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}
export type TFn = ReturnType<typeof makeT>;
export const isRtl = (l: Lang) => l !== 'en';
