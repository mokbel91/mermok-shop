'use client';

import { useEffect } from 'react';
import type { Locale } from '@mermok/shared';
import { useUi } from './UiProvider';

/**
 * Render on pages whose dynamic params differ per locale (product slugs, CMS pages),
 * so the language switcher keeps the user on the same page (FR-05).
 *
 * @example <LocaleAlternates params={{ de: { slug: 'kupfer-kandelaber' }, en: { slug: 'copper-candelabra' } }} />
 */
export function LocaleAlternates({ params }: { params: Partial<Record<Locale, Record<string, string>>> }) {
  const { setAlternates } = useUi();
  const key = JSON.stringify(params);
  useEffect(() => {
    setAlternates(JSON.parse(key));
    return () => setAlternates(null);
  }, [key, setAlternates]);
  return null;
}
