'use client';

import { useTranslations } from 'next-intl';
import clsx from 'clsx';

/** Pill quantity stepper: min 1 (or 0 when removable), max = stock. */
export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  small = false,
  disabled = false,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  small?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations('common.qty');
  return (
    <div className={clsx('qty', small && 'qty-s')} role="group" aria-label={t('label')}>
      <button
        type="button"
        aria-label={t('decrease')}
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <span aria-live="polite">{value}</span>
      <button
        type="button"
        aria-label={t('increase')}
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  );
}
