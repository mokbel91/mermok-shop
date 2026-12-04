'use client';

import { List, ShowButton, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Input, Table } from 'antd';
import { dateTime } from '@/lib/format';

interface Row {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  locale: string;
  marketingConsent: boolean;
  createdAt: string;
  orderCount: number;
}

export default function CustomerList() {
  const t = useTranslate();
  const { tableProps, setFilters } = useTable<Row>({ resource: 'customers', syncWithLocation: true });
  return (
    <List canCreate={false}>
      <Input.Search
        allowClear
        placeholder={t('common.search')}
        style={{ width: 280, marginBottom: 16 }}
        onSearch={(v) => setFilters([{ field: 'q', operator: 'eq', value: v }], 'replace')}
      />
      <Table {...tableProps} rowKey="id">
        <Table.Column<Row> title={t('fields.name')} render={(_, r) => [r.firstName, r.lastName].filter(Boolean).join(' ') || '–'} />
        <Table.Column dataIndex="email" title={t('fields.email')} />
        <Table.Column<Row> dataIndex="locale" title={t('fields.locale')} render={(l: string) => l.toUpperCase()} />
        <Table.Column dataIndex="orderCount" title={t('fields.orderCount')} />
        <Table.Column<Row> dataIndex="marketingConsent" title={t('fields.marketing')} render={(v) => (v ? t('common.yes') : t('common.no'))} />
        <Table.Column<Row> dataIndex="createdAt" title={t('fields.createdAt')} sorter render={(v) => dateTime(v)} />
        <Table.Column<Row> title={t('table.actions')} render={(_, r) => <ShowButton hideText aria-label={t('buttons.show')} size="small" recordItemId={r.id} />} />
      </Table>
    </List>
  );
}
