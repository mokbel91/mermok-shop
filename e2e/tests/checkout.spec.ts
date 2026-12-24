import { expect, test, type Page } from '@playwright/test';
import { expectNoSeriousA11yIssues, primeStorage } from './helpers';

const ADMIN = process.env.ADMIN_URL ?? 'http://127.0.0.1:3001';
const email = `e2e+${Date.now()}@example.de`;
let orderNumber = '';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Labels may carry a required marker ("Vorname *"), so match from the start. */
async function fill(page: Page, label: string, value: string) {
  await page.getByLabel(new RegExp(`^${esc(label)}`)).first().fill(value);
}

test.describe.serial('order request → admin → withdrawal', () => {
  test('customer sends an order request (FR-19, FR-24, FR-27–FR-32)', async ({ page }) => {
    await primeStorage(page);
    await page.goto('/de/p/kupfer-serviettenhalter');
    await page.getByRole('button', { name: 'In den Warenkorb' }).first().click();

    // mini-cart drawer opens with the item
    const drawer = page.getByRole('dialog', { name: /Ihr Warenkorb/ });
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Kupfer-Serviettenhalter');
    await drawer.getByRole('link', { name: 'Zur Kasse' }).click();

    // step 1: contact & address
    await expect(page).toHaveURL(/\/de\/kasse$/);
    await fill(page, 'E-Mail-Adresse', email);
    await fill(page, 'Vorname', 'Anna');
    await fill(page, 'Nachname', 'Schmidt');
    await fill(page, 'Straße', 'Hauptstraße');
    await fill(page, 'Hausnr.', '12');
    await fill(page, 'PLZ', '1011'); // invalid first
    await fill(page, 'Ort', 'Berlin');
    await page.getByRole('button', { name: 'Weiter zur Lieferung' }).click();
    await expect(page).toHaveURL(/\/de\/kasse$/); // blocked by PLZ validation
    await fill(page, 'PLZ', '10115');
    await expectNoSeriousA11yIssues(page);
    await page.getByRole('button', { name: 'Weiter zur Lieferung' }).click();

    // step 2: delivery
    await expect(page).toHaveURL(/\/de\/kasse\/versand/);
    await page.getByText('DHL Express').first().click();
    await page.getByRole('link', { name: 'Bestellung prüfen' }).click();

    // step 3: review – the button must say "Bestellanfrage senden" (§312j, Phase 1)
    await expect(page).toHaveURL(/\/de\/kasse\/pruefen/);
    const submit = page.getByRole('button', { name: 'Bestellanfrage senden' });
    await expect(submit).toBeVisible();
    await page.getByRole('checkbox', { name: /Allgemeinen Geschäftsbedingungen/ }).check();
    await submit.click();

    // confirmation
    await expect(page).toHaveURL(/\/de\/kasse\/danke/);
    const number = page.getByText(/MRK-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}/).first();
    await expect(number).toBeVisible();
    orderNumber = (await number.textContent())!.match(/MRK-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}/)![0];
  });

  test('order desk confirms the request in the admin (FR-45)', async ({ page }) => {
    expect(orderNumber).not.toBe('');
    await page.goto(`${ADMIN}/login`);
    await page.getByLabel('E-Mail').fill(process.env.SEED_ADMIN_EMAIL ?? 'admin@mermok.de');
    await page.getByLabel('Passwort').fill(process.env.SEED_ADMIN_PASSWORD ?? 'Mermok!2026');
    await page.getByRole('button', { name: 'Anmelden' }).click();
    await expect(page).not.toHaveURL(/login/);

    await page.goto(`${ADMIN}/orders`);
    await expect(page.getByRole('heading', { name: 'Bestellanfragen', exact: true })).toBeVisible();
    const row = page.getByRole('row', { name: new RegExp(orderNumber) });
    await row.getByRole('button', { name: 'Anzeigen' }).or(row.getByRole('link', { name: 'Anzeigen' })).first().click();
    await expect(page).toHaveURL(/\/orders\/show\//);
    await page.getByRole('button', { name: 'Setzen auf: Bestätigt' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Speichern' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('Bestätigt').first()).toBeVisible();
  });

  test('customer withdraws from the contract (§356a BGB)', async ({ page }) => {
    expect(orderNumber).not.toBe('');
    await primeStorage(page);
    await page.goto(`/de/widerruf?order=${orderNumber}&email=${encodeURIComponent(email)}`);
    await expect(page.getByLabel('Bestellnummer')).toHaveValue(orderNumber);
    await page.getByLabel('Vollständiger Name').fill('Anna Schmidt');
    await page.getByRole('button', { name: 'Vertrag widerrufen' }).click();
    await page.getByRole('button', { name: 'Widerruf bestätigen' }).click();
    await expect(page.getByRole('heading', { name: 'Ihr Widerruf ist eingegangen' })).toBeVisible();
  });
});
