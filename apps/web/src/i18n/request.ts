import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';

/**
 * Messages are split per namespace (messages/<locale>/<namespace>.json) so
 * features can own their strings: common, home, shop, product, cart, checkout,
 * account, content… Each file's top-level object becomes `t('<namespace>.key')`.
 */
export const NAMESPACES = [
  'common',
  'home',
  'shop',
  'product',
  'cart',
  'checkout',
  'account',
  'content',
] as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const entries = await Promise.all(
    NAMESPACES.map(async (ns) => {
      try {
        return [ns, (await import(`../../messages/${locale}/${ns}.json`)).default] as const;
      } catch {
        return [ns, {}] as const;
      }
    }),
  );
  return {
    locale,
    messages: Object.fromEntries(entries),
    timeZone: 'Europe/Berlin',
  };
});
