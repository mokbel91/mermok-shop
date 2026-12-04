import { expect, test } from '@playwright/test';
import { expectNoSeriousA11yIssues, primeStorage } from './helpers';

test.beforeEach(async ({ page }) => primeStorage(page));

test('home renders per locale with correct lang/dir', async ({ page }) => {
  for (const [locale, dir] of [
    ['de', 'ltr'],
    ['en', 'ltr'],
    ['ar', 'rtl'],
  ] as const) {
    await page.goto(`/${locale}`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.locator('html')).toHaveAttribute('dir', dir);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('article.card').first()).toBeVisible();
  }
});

test('language switch keeps the user on the same product (FR-05)', async ({ page, isMobile }) => {
  test.skip(isMobile, 'switcher is in the mobile menu');
  await page.goto('/de/p/kupfer-kandelaber');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Luxus-Kupferkandelaber');
  await page.getByRole('button', { name: /Sprache/ }).click();
  await page.getByRole('option', { name: /English/ }).click();
  await expect(page).toHaveURL(/\/en\/p\/copper-candelabra/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Luxury Copper Candelabra');
});

test('shop filters narrow the grid (FR-13)', async ({ page }) => {
  await page.goto('/de/shop?finish=lacquered');
  const cards = page.locator('article.card');
  await expect(cards.first()).toBeVisible();
  const n = await cards.count();
  await page.goto('/de/shop');
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThan(n);
});

test('localized 404 is shown to visitors (FR-42)', async ({ page }) => {
  const res = await page.goto('/de/gibt-es-nicht');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('main')).toContainText('404');
  await expect(page.getByRole('search').or(page.locator('form[role=search]')).first()).toBeVisible();
});

for (const path of ['/de', '/de/shop', '/de/p/kupfer-kandelaber', '/ar/p/copper-candelabra', '/de/kontakt', '/de/widerruf', '/de/warenkorb']) {
  test(`a11y: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expectNoSeriousA11yIssues(page);
  });
}
