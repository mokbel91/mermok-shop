import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { I18nProvider } from '@refinedev/core';
import de from '../../public/locales/de/common.json';
import en from '../../public/locales/en/common.json';
import ar from '../../public/locales/ar/common.json';
import { currentLang } from './http';

export const ADMIN_LOCALES = ['de', 'en', 'ar'] as const;
export type AdminLocale = (typeof ADMIN_LOCALES)[number];

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { de: { common: de }, en: { common: en }, ar: { common: ar } },
    lng: 'de',
    fallbackLng: 'de',
    defaultNS: 'common',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export { i18n };

/** Refine i18n bridge (admin UI language DE / EN / AR, per staff member). */
export const i18nProvider: I18nProvider = {
  translate: (key: string, options?: unknown, defaultMessage?: string) => {
    const opts = (typeof options === 'object' && options ? options : {}) as Record<string, unknown>;
    const fallback = typeof options === 'string' ? options : defaultMessage;
    return i18n.t(key, { ...opts, defaultValue: fallback ?? key }) as string;
  },
  changeLocale: async (lang: string) => {
    try {
      localStorage.setItem('mk_admin_lang', lang);
    } catch {
      /* ignore */
    }
    await i18n.changeLanguage(lang);
  },
  getLocale: () => i18n.language || currentLang(),
};
