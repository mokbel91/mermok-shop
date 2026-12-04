import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against running apps (definition of done: checkout, admin
 * order handling, withdrawal, accessibility). Start the stack first:
 *   pnpm infra:up && pnpm db:seed && pnpm build && pnpm start (api :4000, web :3000, admin :3001)
 */
export default defineConfig({
  testDir: './tests',
  timeout: 120_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.WEB_URL ?? 'http://127.0.0.1:3000',
    locale: 'de-DE',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /storefront\.spec/ },
  ],
});
