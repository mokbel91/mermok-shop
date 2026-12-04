import { isLocale, type Locale } from '@mermok/shared';

/** localStorage key holding the language the visitor picked themselves. */
const KEY = 'mk_locale';

/** The language the visitor explicitly chose, if any. */
export function getStoredLocale(): Locale | null {
  try {
    const value = localStorage.getItem(KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

/** Remember an explicit choice; it wins over the browser language from now on. */
export function storeLocale(locale: Locale): void {
  try {
    localStorage.setItem(KEY, locale);
  } catch {
    /* storage blocked (private mode etc.) – the choice just isn't remembered */
  }
}

/** First supported language in the browser's preference list (`de-AT` → `de`). */
export function detectBrowserLocale(): Locale | null {
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const tag of preferred) {
    const base = tag?.slice(0, 2).toLowerCase();
    if (isLocale(base)) return base;
  }
  return null;
}

/** Crawlers must see every locale at its own URL, so they are never redirected. */
export function isBot(): boolean {
  return navigator.webdriver || /bot|crawl|spider|slurp|lighthouse|preview/i.test(navigator.userAgent);
}
