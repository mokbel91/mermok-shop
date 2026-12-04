'use client';

import { useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SORTS, type SortKey } from './shop-params';

/** Sort control (FR-14). Keeps the current (localized) path and other params. */
export function SortSelect({ value }: { value: SortKey }) {
  const t = useTranslations('shop');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <label className="chip" style={{ gap: 6, cursor: 'default' }}>
      {t('sort')}
      <select
        value={value}
        onChange={(e) => {
          const next = new URLSearchParams(params.toString());
          if (e.target.value === 'featured') next.delete('sort');
          else next.set('sort', e.target.value);
          const qs = next.toString();
          router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
        }}
        style={{ border: 0, background: 'transparent', fontFamily: 'inherit', fontWeight: 600, fontSize: 13, color: 'var(--color-ink-900)', cursor: 'pointer' }}
      >
        {SORTS.map((s) => (
          <option key={s} value={s}>
            {t(`sorts.${s}`)}
          </option>
        ))}
      </select>
    </label>
  );
}
