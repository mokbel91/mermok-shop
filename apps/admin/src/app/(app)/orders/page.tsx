'use client';

import { List, ShowButton, useTable } from '@refinedev/antd';
import { useTranslate, type CrudFilters } from '@refinedev/core';
import { Button, Input, Space, Table, Tabs } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { ORDER_STATUSES } from '@mermok/shared';
import { dateTime, euro } from '@/lib/format';
import { StatusTag } from '@/components/StatusTag';

interface Row {
  id: string;
  number: string;
  status: string;
  email: string;
  totalCents: number;
  deliveryMethod: string;
  createdAt: string;
  shippingAddress: Record<string, string>;
  items: Array<{ quantity: number }>;
}

/** Order-request inbox by status (FR-45). */
export default function OrderList() {
  const t = useTranslate();
  const { tableProps, setFilters, filters } = useTable<Row>({
    resource: 'orders',
    pagination: { pageSize: 25 },
    sorters: { initial: [{ field: 'createdAt', order: 'desc' }] },
    syncWithLocation: true,
  });
  const cur = (f: string) => (filters as CrudFilters).find((x) => 'field' in x && x.field === f)?.value as string | undefined;
  const status = cur('status') ?? 'ALL';
  const q = cur('q');
  const exportHref = `/api/v1/admin/orders/export.csv?${new URLSearchParams({
    ...(status !== 'ALL' ? { status } : {}),
    ...(q ? { q } : {}),
  }).toString()}`;

  return (
    <List
      canCreate={false}
      headerButtons={
        <Button icon={<DownloadOutlined />} href={exportHref}>
          {t('orders.exportCsv')}
        </Button>
      }
    >
      <Tabs
        activeKey={status}
        onChange={(k) => setFilters([{ field: 'status', operator: 'eq', value: k === 'ALL' ? undefined : k }], 'merge')}
        items={[{ key: 'ALL', label: t('orders.allStatuses') }, ...ORDER_STATUSES.map((s) => ({ key: s, label: t(`status.${s}`) }))]}
      />
      <Space style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          defaultValue={q}
          placeholder={t('orders.search')}
          style={{ width: 280 }}
          onSearch={(v) => setFilters([{ field: 'q', operator: 'eq', value: v }], 'merge')}
        />
      </Space>
      <Table {...tableProps} rowKey="id">
        <Table.Column<Row> dataIndex="number" title={t('fields.number')} sorter render={(n) => <b>{n}</b>} />
        <Table.Column<Row> dataIndex="createdAt" title={t('fields.createdAt')} sorter render={(v) => dateTime(v)} />
        <Table.Column<Row>
          title={t('fields.customer')}
          render={(_, r) => (
            <Space direction="vertical" size={0}>
              <span>
                {r.shippingAddress?.firstName} {r.shippingAddress?.lastName}
              </span>
              <span style={{ color: '#76675c' }}>{r.email}</span>
            </Space>
          )}
        />
        <Table.Column<Row> dataIndex="items" title={t('fields.items')} render={(items: Row['items']) => items.reduce((n, i) => n + i.quantity, 0)} />
        <Table.Column<Row> dataIndex="totalCents" title={t('fields.total')} sorter render={(v) => euro(v)} />
        <Table.Column<Row> dataIndex="status" title={t('fields.status')} render={(s) => <StatusTag status={s} />} />
        <Table.Column<Row> title={t('table.actions')} render={(_, r) => <ShowButton hideText aria-label={t('buttons.show')} size="small" recordItemId={r.id} />} />
      </Table>
    </List>
  );
}
