import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';

/**
 * Messages are split per namespace (messages/<locale>/<namespace>.json) so
 * features can own their strings: common, home, shop, product, cart, checkout,
 * account, content… Each file's top-level object becomes `t('<namespace>.key')`.
 * The `images` namespace holds the paths of the editable site images.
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
  'images',
] as const;

const API = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4000';

type Messages = Record<string, unknown>;

/** Texts and images that editors changed in the admin ("Texts" page); empty if the API is unreachable. */
async function loadOverrides(locale: string): Promise<Record<string, string>> {
  try {
    const res = await fetch(`${API}/texts?locale=${locale}`, {
      next: { tags: ['texts'], revalidate: 300 },
      signal: AbortSignal.timeout(3000),
    });
    return res.ok ? ((await res.json()) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Replaces existing string leaves only, so a stale or unknown key can never add or break anything. */
function applyOverrides(messages: Messages, overrides: Record<string, string>) {
  for (const [flat, value] of Object.entries(overrides)) {
    const parts = flat.split('.');
    const last = parts.pop();
    if (!last || typeof value !== 'string') continue;
    let node: unknown = messages;
    for (const part of parts) {
      node = node && typeof node === 'object' ? (node as Messages)[part] : undefined;
    }
    if (node && typeof node === 'object' && typeof (node as Messages)[last] === 'string') {
      (node as Messages)[last] = value;
    }
  }
}

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const [entries, overrides] = await Promise.all([
    Promise.all(
      NAMESPACES.map(async (ns) => {
        try {
          return [ns, (await import(`../../messages/${locale}/${ns}.json`)).default] as const;
        } catch {
          return [ns, {}] as const;
        }
      }),
    ),
    loadOverrides(locale),
  ]);
  // The JSON modules are cached and shared between requests: copy before applying overrides.
  const messages = structuredClone(Object.fromEntries(entries)) as Messages;
  applyOverrides(messages, overrides);
  return {
    locale,
    messages,
    timeZone: 'Europe/Berlin',
  };
});
