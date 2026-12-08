'use client';

import { List, useTable } from '@refinedev/antd';
import { useTranslate, useUpdate } from '@refinedev/core';
import { Button, Input, Space, Switch, Table, Tag } from 'antd';
import Link from 'next/link';
import { dateTime } from '@/lib/format';

interface Row {
  id: string;
  orderNumber: string;
  email: string;
  name: string;
  items: string | null;
  reason: string | null;
  receivedAt: string;
  receiptSentAt: string | null;
  processedAt: string | null;
  order: { id: string; status: string } | null;
}

/** Withdrawals (§356a BGB) with their timestamped receipt. */
export default function WithdrawalList() {
  const t = useTranslate();
  const { tableProps, setFilters } = useTable<Row>({ resource: 'withdrawals', syncWithLocation: true });
  const { mutate } = useUpdate();
  return (
    <List canCreate={false}>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder={t('orders.search')}
          style={{ width: 260 }}
          onSearch={(v) => setFilters([{ field: 'q', operator: 'eq', value: v }], 'merge')}
        />
        <Space>
          <Switch onChange={(v) => setFilters([{ field: 'open', operator: 'eq', value: v ? 'true' : undefined }], 'merge')} />
          {t('status.OPEN')}
        </Space>
      </Space>
      <Table
        {...tableProps}
        rowKey="id"
        expandable={{
          expandedRowRender: (r) => <p style={{ whiteSpace: 'pre-wrap' }}>{[r.items, r.reason].filter(Boolean).join('\n\n') || '–'}</p>,
        }}
      >
        <Table.Column<Row> dataIndex="receivedAt" title={t('fields.receivedAt')} sorter render={(v) => dateTime(v)} />
        <Table.Column<Row>
          dataIndex="orderNumber"
          title={t('fields.orderNumber')}
          render={(n, r) => (r.order ? <Link href={`/orders/show/${r.order.id}`}>{n}</Link> : <span>{n}</span>)}
        />
        <Table.Column<Row>
          dataIndex="order"
          title={t('fields.matched')}
          render={(o) => (o ? <Tag color="green">{t('common.yes')}</Tag> : <Tag color="orange">{t('common.no')}</Tag>)}
        />
        <Table.Column dataIndex="name" title={t('fields.name')} />
        <Table.Column dataIndex="email" title={t('fields.email')} />
        <Table.Column<Row>
          dataIndex="processedAt"
          title={t('fields.processed')}
          render={(v) => (v ? dateTime(v) : <Tag color="gold">{t('status.OPEN')}</Tag>)}
        />
        <Table.Column<Row>
          title={t('table.actions')}
          render={(_, r) => (
            <Button size="small" onClick={() => mutate({ resource: 'withdrawals', id: r.id, values: { processed: !r.processedAt } })}>
              {r.processedAt ? t('common.markOpen') : t('common.markProcessed')}
            </Button>
          )}
        />
      </Table>
    </List>
  );
}
