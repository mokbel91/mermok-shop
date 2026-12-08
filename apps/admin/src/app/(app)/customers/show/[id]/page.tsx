'use client';

import { Show } from '@refinedev/antd';
import { useShow, useTranslate } from '@refinedev/core';
import { Card, Col, Descriptions, Row, Table } from 'antd';
import Link from 'next/link';
import { dateTime, euro } from '@/lib/format';
import { StatusTag } from '@/components/StatusTag';

interface OrderRow {
  id: string;
  number: string;
  status: string;
  totalCents: number;
  createdAt: string;
}
interface Customer {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  locale: string;
  marketingConsent: boolean;
  createdAt: string;
  addresses: Array<{ id: string; firstName: string; lastName: string; street: string; houseNumber: string; postalCode: string; city: string; isDefault: boolean }>;
  orders: OrderRow[];
}

export default function CustomerShow() {
  const t = useTranslate();
  const { query } = useShow<Customer>({ resource: 'customers' });
  const c = query.data?.data;
  return (
    <Show isLoading={query.isLoading} canEdit={false} canDelete={false}>
      {c && (
        <Row gutter={24}>
          <Col xs={24} lg={10}>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label={t('fields.name')}>{[c.firstName, c.lastName].filter(Boolean).join(' ') || '–'}</Descriptions.Item>
              <Descriptions.Item label={t('fields.email')}>
                <Link href={`/communications/show/${encodeURIComponent(c.email)}`}>{c.email}</Link>
              </Descriptions.Item>
              <Descriptions.Item label={t('fields.phone')}>{c.phone || '–'}</Descriptions.Item>
              <Descriptions.Item label={t('fields.locale')}>{c.locale.toUpperCase()}</Descriptions.Item>
              <Descriptions.Item label={t('fields.marketing')}>{c.marketingConsent ? t('common.yes') : t('common.no')}</Descriptions.Item>
              <Descriptions.Item label={t('fields.createdAt')}>{dateTime(c.createdAt)}</Descriptions.Item>
            </Descriptions>
            <Card title={t('fields.shippingAddress')} size="small" style={{ marginTop: 16 }}>
              {c.addresses.length === 0 && '–'}
              {c.addresses.map((a) => (
                <p key={a.id}>
                  {a.firstName} {a.lastName}, {a.street} {a.houseNumber}, {a.postalCode} {a.city} {a.isDefault ? '★' : ''}
                </p>
              ))}
            </Card>
          </Col>
          <Col xs={24} lg={14}>
            <Table dataSource={c.orders} rowKey="id" pagination={false} size="small">
              <Table.Column<OrderRow> dataIndex="number" title={t('fields.number')} render={(n, o) => <Link href={`/orders/show/${o.id}`}>{n}</Link>} />
              <Table.Column<OrderRow> dataIndex="status" title={t('fields.status')} render={(s) => <StatusTag status={s} />} />
              <Table.Column<OrderRow> dataIndex="totalCents" title={t('fields.total')} render={(v) => euro(v)} />
              <Table.Column<OrderRow> dataIndex="createdAt" title={t('fields.createdAt')} render={(v) => dateTime(v)} />
            </Table>
          </Col>
        </Row>
      )}
    </Show>
  );
}
