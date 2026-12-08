'use client';

import { List, useTable } from '@refinedev/antd';
import { useTranslate, useUpdate } from '@refinedev/core';
import { App, Button, Input, Modal, Space, Switch, Table, Tag } from 'antd';
import { useState } from 'react';
import Link from 'next/link';
import { dateTime } from '@/lib/format';
import { withdrawalReply } from '@/lib/withdrawal-text';
import { http } from '@/providers/http';

interface Row {
  id: string;
  orderNumber: string;
  email: string;
  locale?: string;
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
  const { message } = App.useApp();
  const [target, setTarget] = useState<Row | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const send = async () => {
    if (!target || !text.trim()) return;
    setSending(true);
    try {
      // same conversation as Polpo Admin → Communication (customer replies are threaded there)
      await http(`/admin/communications/${encodeURIComponent(target.email)}/messages`, {
        method: 'POST',
        body: { direction: 'OUT', body: text.trim(), withdrawalId: target.id },
      });
      message.success(t('wdMsg.sent'));
      setTarget(null);
      setText('');
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setSending(false);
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
        <Table.Column<Row>
          dataIndex="email"
          title={t('fields.email')}
          render={(e: string) => <Link href={`/communications/show/${encodeURIComponent(e)}`}>{e}</Link>}
        />
        <Table.Column<Row>
          dataIndex="processedAt"
          title={t('fields.processed')}
          render={(v) => (v ? dateTime(v) : <Tag color="gold">{t('status.OPEN')}</Tag>)}
        />
        <Table.Column<Row>
          title={t('table.actions')}
          render={(_, r) => (
            <Space wrap>
              <Button size="small" type="primary" onClick={() => { setTarget(r); setText(''); }}>
                {t('wdMsg.button')}
              </Button>
              <Button size="small" onClick={() => mutate({ resource: 'withdrawals', id: r.id, values: { processed: !r.processedAt } })}>
                {r.processedAt ? t('common.markOpen') : t('common.markProcessed')}
              </Button>
            </Space>
          )}
        />
      </Table>
      <Modal
        open={!!target}
        title={target ? `${t('wdMsg.title')}: ${target.name} (${target.orderNumber})` : ''}
        onCancel={() => setTarget(null)}
        onOk={() => void send()}
        okText={t('wdMsg.send')}
        okButtonProps={{ disabled: !text.trim(), loading: sending }}
      >
        <p style={{ color: '#7a6b5f' }}>{t('wdMsg.hint')}</p>
        <Button style={{ marginBottom: 12 }} onClick={() =>
            target &&
            setText(
              withdrawalReply({
                locale: target.locale ?? 'de',
                orderNumber: target.orderNumber,
                returnMethod: target.order && !['SHIPPED', 'COMPLETED'].includes(target.order.status) ? 'NONE' : 'SELF',
                refundMethod: 'ORIGINAL',
              }),
            )
          }>
          {t('wdMsg.template')}
        </Button>
        <Input.TextArea rows={9} value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} />
      </Modal>
    </List>
  );
}
