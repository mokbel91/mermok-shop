import { PricingService } from './pricing.service';
import type { AllSettings } from '../content/settings.service';

const settings = {
  freeShippingThresholdCents: 10000,
  shippingStandardCents: 490,
  shippingExpressCents: 1290,
  giftWrapCents: 490,
  vatRate: 0.19,
} as AllSettings;

describe('PricingService', () => {
  const svc = new PricingService();

  it('charges standard shipping below the free threshold', () => {
    const t = svc.totals([{ unitPriceCents: 7900, quantity: 1 }], 'DHL_STANDARD', false, settings);
    expect(t.subtotalCents).toBe(7900);
    expect(t.shippingCents).toBe(490);
    expect(t.totalCents).toBe(8390);
    expect(t.amountToFreeShippingCents).toBe(2100);
    expect(t.vatIncludedCents).toBe(Math.round(8390 - 8390 / 1.19));
  });

  it('ships free from €100 with DHL Standard', () => {
    const t = svc.totals([{ unitPriceCents: 5000, quantity: 2 }], 'DHL_STANDARD', false, settings);
    expect(t.shippingCents).toBe(0);
    expect(t.amountToFreeShippingCents).toBe(0);
  });

  it('always charges express and adds gift wrap', () => {
    const t = svc.totals([{ unitPriceCents: 12000, quantity: 1 }], 'DHL_EXPRESS', true, settings);
    expect(t.shippingCents).toBe(1290);
    expect(t.giftWrapCents).toBe(490);
    expect(t.totalCents).toBe(13780);
  });

  it('is zero for an empty cart', () => {
    const t = svc.totals([], 'DHL_EXPRESS', true, settings);
    expect(t.totalCents).toBe(0);
  });
});
