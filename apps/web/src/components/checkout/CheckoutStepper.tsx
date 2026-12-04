'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Fragment } from 'react';
import clsx from 'clsx';

export type CheckoutStep = 'address' | 'delivery' | 'payment' | 'review';

/**
 * Phase 1 runs three steps. Phase 2 enables online payment by setting
 * PAYMENT_ENABLED, which inserts "payment" between delivery and review.
 */
export const PAYMENT_ENABLED = false;

export const CHECKOUT_STEPS: CheckoutStep[] = PAYMENT_ENABLED
  ? ['address', 'delivery', 'payment', 'review']
  : ['address', 'delivery', 'review'];

export function CheckoutStepper({ current }: { current: CheckoutStep }) {
  const t = useTranslations('checkout.steps');
  const idx = CHECKOUT_STEPS.indexOf(current);
  return (
    <nav aria-label={t('label')}>
      <ol className="steps" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {CHECKOUT_STEPS.map((s, i) => {
          const done = i < idx;
          const active = i === idx;
          return (
            <Fragment key={s}>
              {i > 0 && <li className="st-l" aria-hidden />}
              <li className={clsx('st', done && 'st-d', active && 'st-c')} aria-current={active ? 'step' : undefined}>
                <b>{done ? <Check size={14} strokeWidth={2} aria-hidden /> : i + 1}</b>
                <span>{t(s)}</span>
                {done && <span className="sr-only">({t('completed')})</span>}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
