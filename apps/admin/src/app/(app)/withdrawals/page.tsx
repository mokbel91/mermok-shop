'use client';

import { List, useTable } from '@refinedev/antd';
import { useTranslate, useUpdate } from '@refinedev/core';
import { App, Button, Input, Popconfirm, Space, Switch, Table, Tag } from 'antd';
import { canTransition, type OrderStatus } from '@mermok/shared';
import Link from 'next/link';
import { dateTime } from '@/lib/format';
import { http } from '@/providers/http';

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
  const { tableProps, setFilters, tableQuery } = useTable<Row>({ resource: 'withdrawals', syncWithLocation: true });
  const { mutate } = useUpdate();
  const { message } = App.useApp();

  const cancelOrder = async (r: Row) => {
    if (!r.order) return;
    try {
      await http(`/admin/orders/${r.order.id}/status`, { method: 'PATCH', body: { status: 'CANCELLED', note: `Widerruf ${r.orderNumber}`, notify: true } });
      message.success(t('withdrawals.cancelled'));
      void tableQuery.refetch();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const sendReturn = async (r: Row) => {
    try {
      const { data } = await http<{ ok: boolean; error?: string }>(`/admin/withdrawals/${r.id}/return-instructions`, { method: 'POST', body: {} });
      if (data.ok) message.success(t('withdrawals.returnSent'));
      else message.error(t('withdrawals.returnFailed', { error: data.error ?? '' }));
    } catch (e) {
      message.error((e as Error).message);
    }
  };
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
            <Space wrap>
              <Button size="small" href={`mailto:${r.email}?subject=${encodeURIComponent(r.orderNumber)}`}>
                {t('withdrawals.contact')}
              </Button>
              {r.order && (
                <Link href={`/orders/show/${r.order.id}`}>
                  <Button size="small">{t('withdrawals.openOrder')}</Button>
                </Link>
              )}
              {r.order && canTransition(r.order.status as OrderStatus, 'CANCELLED') && (
                <Popconfirm title={t('withdrawals.cancelConfirm', { number: r.orderNumber })} onConfirm={() => void cancelOrder(r)}>
                  <Button size="small" danger>
                    {t('withdrawals.cancel')}
                  </Button>
                </Popconfirm>
              )}
              <Button size="small" onClick={() => void sendReturn(r)}>
                {t('withdrawals.returnInstructions')}
              </Button>
              <Button size="small" onClick={() => mutate({ resource: 'withdrawals', id: r.id, values: { processed: !r.processedAt } })}>
                {r.processedAt ? t('common.markOpen') : t('common.markProcessed')}
              </Button>
            </Space>
          )}
        />
      </Table>
    </List>
  );
}
