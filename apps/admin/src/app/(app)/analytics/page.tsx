'use client';

import { useTranslate } from '@refinedev/core';
import { Alert, Card, Segmented, Space, Table, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { http, type ApiHttpError } from '@/providers/http';

interface Row {
  productId: string;
  sku: string;
  name: string;
  status: string;
  views: number;
  clicks: number;
  addToCart: number;
  cartRate: number | null;
}

const SHOP = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://mermok.de';

/** Product demand: views, clicks from lists and add-to-cart per product (counts only, no visitor data). */
export default function AnalyticsPage() {
  const t = useTranslate();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<{ from: string; rows: Row[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    http<{ from: string; rows: Row[] }>(`/admin/analytics/products?days=${days}`)
      .then((r) => setData(r.data))
      .catch((e: ApiHttpError) => setError(e.message));
  }, [days]);

  const num = (n: number) => n.toLocaleString('de-DE');
  return (
    <Card
      title={t('analytics.title')}
      extra={
        <Segmented
          value={days}
          onChange={(v) => setDays(Number(v))}
          options={[7, 30, 90, 365].map((d) => ({ value: d, label: t('analytics.days', { count: d }) }))}
        />
      }
    >
      <Space direction="vertical" style={{ width: '100%' }} size={16}>
        <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
          {t('analytics.intro')}
        </Typography.Paragraph>
        <Alert
          type="info"
          showIcon
          message={t('analytics.ownDevices')}
          description={
            <Typography.Text copyable={{ text: `${SHOP}/de?stats=off` }}>
              <code>{`${SHOP}/de?stats=off`}</code>
            </Typography.Text>
          }
        />
        {error && <Alert type="error" showIcon message={error} />}
        <Table<Row>
          rowKey="productId"
          size="small"
          loading={!data && !error}
          dataSource={data?.rows ?? []}
          pagination={{ pageSize: 50, hideOnSinglePage: true }}
          scroll={{ x: 640 }}
          locale={{ emptyText: t('analytics.empty') }}
        >
          <Table.Column<Row> title="#" width={48} render={(_, __, i) => i + 1} />
          <Table.Column<Row> dataIndex="name" title={t('analytics.product')} render={(n: string, r) => (
            <a href={`/products/edit/${r.productId}`}>
              {n} <Typography.Text type="secondary">({r.sku})</Typography.Text>
            </a>
          )} />
          <Table.Column<Row> dataIndex="views" title={t('analytics.views')} align="right" sorter={(a, b) => a.views - b.views} render={num} />
          <Table.Column<Row> dataIndex="clicks" title={t('analytics.clicks')} align="right" sorter={(a, b) => a.clicks - b.clicks} render={num} />
          <Table.Column<Row> dataIndex="addToCart" title={t('analytics.addToCart')} align="right" defaultSortOrder="descend" sorter={(a, b) => a.addToCart - b.addToCart} render={num} />
          <Table.Column<Row> dataIndex="cartRate" title={t('analytics.cartRate')} align="right" sorter={(a, b) => (a.cartRate ?? -1) - (b.cartRate ?? -1)} render={(v: number | null) => (v == null ? '–' : `${v.toLocaleString('de-DE')} %`)} />
        </Table>
      </Space>
    </Card>
  );
}
