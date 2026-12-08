'use client';

import { List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { CloudDownloadOutlined } from '@ant-design/icons';
import { App, Badge, Button, Input, Space, Switch, Table, Tag, Tooltip, Typography } from 'antd';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { dateTime } from '@/lib/format';
import { http } from '@/providers/http';

interface Row {
  email: string;
  name: string | null;
  orderCount: number;
  openOrders: number;
  openInquiries: number;
  openWithdrawals: number;
  messageCount: number;
  lastActivity: string;
  lastMessage: string | null;
  lastDirection: string | null;
}

interface ImportStatus {
  configured: boolean;
  running: boolean;
  lastRun: { at: string; imported: number; scanned: number; error?: string } | null;
}

const threadHref = (email: string) => `/communications/show/${encodeURIComponent(email)}`;

/** Communication centre: one row per customer (e-mail address). */
export default function CommunicationList() {
  const t = useTranslate();
  const { message } = App.useApp();
  const { tableProps, setFilters, tableQuery } = useTable<Row>({
    resource: 'communications',
    syncWithLocation: true,
  });
  const set = (field: string, value: unknown) =>
    setFilters([{ field, operator: 'eq', value }], 'merge');
  const [imp, setImp] = useState<ImportStatus | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    http<ImportStatus>('/admin/communications/import')
      .then((r) => setImp(r.data))
      .catch(() => undefined);
  }, []);

  const runImport = async () => {
    setImporting(true);
    try {
      const { data } = await http<{ imported: number; scanned: number }>(
        '/admin/communications/import',
        { method: 'POST' },
      );
      message.success(t('comms.imported', { count: data.imported }));
      await tableQuery.refetch();
      setImp((await http<ImportStatus>('/admin/communications/import')).data);
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <List
      canCreate={false}
      headerButtons={
        <Tooltip
          title={
            imp?.configured
              ? imp.lastRun
                ? `${t('comms.lastImport')}: ${dateTime(imp.lastRun.at)}`
                : undefined
              : t('comms.importNotConfigured')
          }
        >
          <Button
            icon={<CloudDownloadOutlined />}
            loading={importing}
            disabled={!imp?.configured}
            onClick={() => void runImport()}
          >
            {t('comms.import')}
          </Button>
        </Tooltip>
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder={t('comms.search')}
          style={{ width: 280 }}
          onSearch={(v) => set('q', v)}
        />
        <Space>
          <Switch onChange={(v) => set('open', v ? 'true' : undefined)} />
          <span>{t('comms.onlyOpen')}</span>
        </Space>
      </Space>
      <Table {...tableProps} rowKey="email">
        <Table.Column<Row>
          title={t('fields.customer')}
          render={(_, r) => (
            <Link href={threadHref(r.email)}>
              <Typography.Text strong>{r.name || r.email}</Typography.Text>
              {r.name && (
                <>
                  <br />
                  <Typography.Text type="secondary">{r.email}</Typography.Text>
                </>
              )}
            </Link>
          )}
        />
        <Table.Column<Row>
          title={t('resources.orders')}
          render={(_, r) => (
            <Space>
              {r.orderCount}
              {r.openOrders > 0 && (
                <Tag color="gold">{t('comms.openCount', { count: r.openOrders })}</Tag>
              )}
            </Space>
          )}
        />
        <Table.Column<Row>
          title={t('resources.inquiries')}
          render={(_, r) => (r.openInquiries > 0 ? <Badge count={r.openInquiries} /> : '–')}
        />
        <Table.Column<Row>
          title={t('resources.withdrawals')}
          render={(_, r) => (r.openWithdrawals > 0 ? <Badge count={r.openWithdrawals} color="red" /> : '–')}
        />
        <Table.Column<Row>
          title={t('comms.lastMessage')}
          render={(_, r) =>
            r.lastMessage ? (
              <Space size={6}>
                <Tag color={r.lastDirection === 'OUT' ? 'gold' : 'blue'}>
                  {t(
                    r.lastDirection === 'OUT'
                      ? 'orders.messages.fromShop'
                      : 'orders.messages.fromCustomer',
                  )}
                </Tag>
                <span dir="auto">
                  {r.lastMessage.length > 80 ? `${r.lastMessage.slice(0, 80)}…` : r.lastMessage}
                </span>
              </Space>
            ) : (
              '–'
            )
          }
        />
        <Table.Column<Row>
          dataIndex="lastActivity"
          title={t('comms.lastActivity')}
          render={(v) => dateTime(v)}
        />
      </Table>
    </List>
  );
}
