import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatPrice, vatIncludedCents } from './money';
import { canTransition, formatOrderNumber } from './orders';
import { toLocale } from './locales';
import { addressSchema } from './schemas';

const nbsp = (s: string) => s.replace(/ /g, ' ');

test('formats prices per locale', () => {
  assert.equal(nbsp(formatPrice(7900, 'de')), '79,00 €');
  assert.equal(formatPrice(7900, 'en'), '€79.00');
  assert.equal(nbsp(formatPrice(7900, 'ar')), '79,00 €');
});

test('computes included VAT', () => {
  assert.equal(vatIncludedCents(11900), 1900);
});

test('order workflow and numbering', () => {
  assert.ok(canTransition('NEW', 'CONFIRMED'));
  assert.ok(!canTransition('NEW', 'SHIPPED'));
  assert.equal(formatOrderNumber(2026, 42), 'MRK-2026-00042');
});

test('locale parsing', () => {
  assert.equal(toLocale('ar-EG'), 'ar');
  assert.equal(toLocale('fr'), 'de');
});

test('german postal code validation', () => {
  const base = {
    firstName: 'Anna',
    lastName: 'Schmidt',
    street: 'Hauptstraße',
    houseNumber: '1',
    city: 'Berlin',
    country: 'DE' as const,
  };
  assert.ok(addressSchema.safeParse({ ...base, postalCode: '10115' }).success);
  assert.ok(!addressSchema.safeParse({ ...base, postalCode: '1011' }).success);
});
