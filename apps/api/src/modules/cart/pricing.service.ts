import { Injectable } from '@nestjs/common';
import { DELIVERY_DAYS, vatIncludedCents, type CartTotalsDto, type DeliveryMethod, type DeliveryOptionDto } from '@mermok/shared';
import type { AllSettings } from '../content/settings.service';

/** All money maths lives here (integer cents, gross prices incl. VAT). */
@Injectable()
export class PricingService {
  shippingCents(method: DeliveryMethod, subtotalCents: number, s: AllSettings): number {
    if (subtotalCents === 0) return 0;
    if (method === 'DHL_EXPRESS') return s.shippingExpressCents;
    return subtotalCents >= s.freeShippingThresholdCents ? 0 : s.shippingStandardCents;
  }

  totals(
    lines: Array<{ unitPriceCents: number; quantity: number }>,
    method: DeliveryMethod,
    giftWrap: boolean,
    s: AllSettings,
  ): CartTotalsDto {
    const subtotalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const shippingCents = this.shippingCents(method, subtotalCents, s);
    const giftWrapCents = giftWrap && subtotalCents > 0 ? s.giftWrapCents : 0;
    const totalCents = subtotalCents + shippingCents + giftWrapCents;
    return {
      subtotalCents,
      shippingCents,
      giftWrapCents,
      totalCents,
      vatIncludedCents: vatIncludedCents(totalCents, s.vatRate),
      freeShippingThresholdCents: s.freeShippingThresholdCents,
      amountToFreeShippingCents: Math.max(0, s.freeShippingThresholdCents - subtotalCents),
    };
  }

  deliveryOptions(subtotalCents: number, s: AllSettings, labels: Record<DeliveryMethod, string>): DeliveryOptionDto[] {
    return [
      {
        method: 'DHL_STANDARD',
        label: labels.DHL_STANDARD,
        priceCents: this.shippingCents('DHL_STANDARD', Math.max(subtotalCents, 1), s),
        etaDaysMin: DELIVERY_DAYS.DHL_STANDARD.min,
        etaDaysMax: DELIVERY_DAYS.DHL_STANDARD.max,
      },
      {
        method: 'DHL_EXPRESS',
        label: labels.DHL_EXPRESS,
        priceCents: s.shippingExpressCents,
        etaDaysMin: DELIVERY_DAYS.DHL_EXPRESS.min,
        etaDaysMax: DELIVERY_DAYS.DHL_EXPRESS.max,
      },
    ];
  }
}
