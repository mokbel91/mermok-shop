'use client';

import { useCustom, useTranslate } from '@refinedev/core';
import { Card, Col, List as AList, Row, Skeleton, Statistic, Tag, Typography } from 'antd';
import Link from 'next/link';
import { euro, dateTime } from '@/lib/format';
import { StatusTag } from '@/components/StatusTag';

interface Dashboard {
  newToday: number;
  newOpen: Array<{ id: string; number: string; email: string; totalCents: number; createdAt: string }>;
  awaitingPaymentOver3Days: Array<{ id: string; number: string; email: string; totalCents: number; updatedAt: string }>;
  lowStock: Array<{ id: string; sku: string; stock: number; name: string }>;
  untranslated: Array<{ id: string; sku: string; name: string; missing: string[] }>;
  openInquiries: number;
  openWithdrawals: number;
  ordersByStatus: Record<string, number>;
}

/** Start page: today's requests, overdue payments, low stock, untranslated items. */
export default function DashboardPage() {
  const t = useTranslate();
  const { data, isLoading } = useCustom<Dashboard>({ url: '/api/v1/admin/dashboard', method: 'get' });
  const d = data?.data;

  if (isLoading || !d) return <Skeleton active />;

  const empty = <Typography.Text type="secondary">{t('dashboard.none')}</Typography.Text>;

  return (
    <div style={{ padding: 4 }}>
      <Typography.Title level={2} style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 500 }}>
        {t('dashboard.title')}
      </Typography.Title>
      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title={t('dashboard.newToday')} value={d.newToday} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title={t('dashboard.awaitingPayment')} value={d.awaitingPaymentOver3Days.length} valueStyle={d.awaitingPaymentOver3Days.length ? { color: '#8c5a0b' } : undefined} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Link href="/inquiries">
            <Card hoverable>
              <Statistic title={t('dashboard.openInquiries')} value={d.openInquiries} />
            </Card>
          </Link>
        </Col>
        <Col xs={12} md={6}>
          <Link href="/withdrawals">
            <Card hoverable>
              <Statistic title={t('dashboard.openWithdrawals')} value={d.openWithdrawals} valueStyle={d.openWithdrawals ? { color: '#a63a28' } : undefined} />
            </Card>
          </Link>
        </Col>

        <Col xs={24} lg={12}>
          <Card title={t('dashboard.newOpen')}>
            {d.newOpen.length ? (
              <AList
                dataSource={d.newOpen}
                renderItem={(o) => (
                  <AList.Item extra={<b>{euro(o.totalCents)}</b>}>
                    <AList.Item.Meta title={<Link href={`/orders/show/${o.id}`}>{o.number}</Link>} description={`${o.email} · ${dateTime(o.createdAt)}`} />
                  </AList.Item>
                )}
              />
            ) : (
              empty
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title={t('dashboard.awaitingPayment')}>
            {d.awaitingPaymentOver3Days.length ? (
              <AList
                dataSource={d.awaitingPaymentOver3Days}
                renderItem={(o) => (
                  <AList.Item extra={<b>{euro(o.totalCents)}</b>}>
                    <AList.Item.Meta title={<Link href={`/orders/show/${o.id}`}>{o.number}</Link>} description={`${o.email} · ${dateTime(o.updatedAt)}`} />
                  </AList.Item>
                )}
              />
            ) : (
              empty
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={t('dashboard.lowStock')}>
            {d.lowStock.length ? (
              <AList
                dataSource={d.lowStock}
                renderItem={(p) => (
                  <AList.Item extra={<Tag color={p.stock === 0 ? 'red' : 'orange'}>{p.stock}</Tag>}>
                    <Link href={`/products/edit/${p.id}`}>{p.name}</Link> <Typography.Text type="secondary">{p.sku}</Typography.Text>
                  </AList.Item>
                )}
              />
            ) : (
              empty
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={t('dashboard.untranslated')}>
            {d.untranslated.length ? (
              <AList
                dataSource={d.untranslated}
                renderItem={(p) => (
                  <AList.Item>
                    <AList.Item.Meta
                      title={<Link href={`/products/edit/${p.id}`}>{p.name}</Link>}
                      description={t('dashboard.missing', { locales: p.missing.join(', ').toUpperCase() })}
                    />
                  </AList.Item>
                )}
              />
            ) : (
              empty
            )}
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title={t('dashboard.ordersByStatus')}>
            <AList
              dataSource={Object.entries(d.ordersByStatus)}
              locale={{ emptyText: t('dashboard.none') }}
              renderItem={([status, count]) => (
                <AList.Item extra={<b>{count}</b>}>
                  <Link href={`/orders?status=${status}`}>
                    <StatusTag status={status} />
                  </Link>
                </AList.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
