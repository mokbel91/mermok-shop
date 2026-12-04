import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Dismiss the cookie banner the way a visitor would ("Nur notwendige"). */
export async function acceptNecessaryCookies(page: Page) {
  const btn = page.getByRole('button', { name: /^(Nur notwendige|Necessary only|الضرورية فقط)$/ });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}

/** Preset consent + dismissed language banner before the first page load. */
export async function primeStorage(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('mk_consent_v1', JSON.stringify({ necessary: true, statistics: false, decidedAt: new Date().toISOString() }));
    localStorage.setItem('mk_lang_banner_dismissed', '1');
  });
}

/** WCAG 2.2 AA scan: no serious or critical violations (definition of done). */
export async function expectNoSeriousA11yIssues(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    bad.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`),
  ).toEqual([]);
}
