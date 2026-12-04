'use client';

import { useLocale } from 'next-intl';
import { useEffect } from 'react';
import type { Locale } from '@mermok/shared';
import { detectBrowserLocale, getStoredLocale, isBot } from '@/lib/locale-preference';
import { useSwitchLocale } from './LanguageSwitcher';

/**
 * Puts the visitor on their language, keeping them on the same page:
 * 1. the language they picked in the switcher (localStorage), otherwise
 * 2. the browser's language, if we support it.
 * Crawlers are left alone so every locale stays indexable at its own URL.
 */
export function LocaleAutoSwitch() {
  const locale = useLocale() as Locale;
  const { switchTo } = useSwitchLocale();

  useEffect(() => {
    if (isBot()) return;
    const target = getStoredLocale() ?? detectBrowserLocale();
    if (target && target !== locale) switchTo(target);
    // switchTo is recreated every render; re-running only on locale change is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);

  return null;
}
