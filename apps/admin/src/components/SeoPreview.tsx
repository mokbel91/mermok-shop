'use client';

import { useTranslate } from '@refinedev/core';
import { Typography } from 'antd';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://mermok.de';

/** Google-style search result preview (title ≈ 60, description ≈ 155 characters). */
export function SeoPreview({ title, description, path }: { title: string; description: string; path: string }) {
  const t = useTranslate();
  const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
  return (
    <div>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {t('products.seoPreview')}
      </Typography.Text>
      <div className="mk-seo-preview" dir="auto">
        <div className="u">{`${SITE.replace(/^https?:\/\//, '')}${path}`}</div>
        <div className="t">{cut(`${title || '—'} | Mermok`, 62)}</div>
        <div className="d">{cut(description || '—', 158)}</div>
      </div>
    </div>
  );
}
