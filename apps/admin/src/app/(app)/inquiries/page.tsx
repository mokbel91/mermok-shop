'use client';

import { List, ShowButton, useTable } from '@refinedev/antd';
import { useTranslate, type CrudFilters } from '@refinedev/core';
import { Input, Select, Space, Table, Tag } from 'antd';
import { dateTime } from '@/lib/format';
import { StatusTag } from '@/components/StatusTag';

interface Row {
  id: string;
  topic: string;
  status: string;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

export default function InquiryList() {
  const t = useTranslate();
  const { tableProps, setFilters, filters } = useTable<Row>({ resource: 'inquiries', syncWithLocation: true });
  const cur = (f: string) => (filters as CrudFilters).find((x) => 'field' in x && x.field === f)?.value as string | undefined;
  const set = (field: string, value: unknown) => setFilters([{ field, operator: 'eq', value }], 'merge');
  return (
    <List canCreate={false}>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search allowClear placeholder={t('common.search')} style={{ width: 240 }} onSearch={(v) => set('q', v)} />
        <Select
          allowClear
          placeholder={t('fields.status')}
          style={{ width: 160 }}
          value={cur('status')}
          onChange={(v) => set('status', v)}
          options={['OPEN', 'ANSWERED', 'CLOSED'].map((s) => ({ value: s, label: t(`status.${s}`) }))}
        />
        <Select
          allowClear
          placeholder={t('fields.topic')}
          style={{ width: 180 }}
          value={cur('topic')}
          onChange={(v) => set('topic', v)}
          options={['GENERAL', 'ORDER', 'CUSTOM', 'B2B'].map((s) => ({ value: s, label: t(`topics.${s}`) }))}
        />
      </Space>
      <Table {...tableProps} rowKey="id">
        <Table.Column<Row> dataIndex="createdAt" title={t('fields.receivedAt')} sorter render={(v) => dateTime(v)} />
        <Table.Column<Row> dataIndex="topic" title={t('fields.topic')} render={(v) => <Tag>{t(`topics.${v}`)}</Tag>} />
        <Table.Column dataIndex="name" title={t('fields.name')} />
        <Table.Column dataIndex="email" title={t('fields.email')} />
        <Table.Column<Row> dataIndex="message" title={t('fields.message')} render={(m: string) => (m.length > 80 ? `${m.slice(0, 80)}…` : m)} />
        <Table.Column<Row> dataIndex="status" title={t('fields.status')} render={(s) => <StatusTag status={s} />} />
        <Table.Column<Row> title={t('table.actions')} render={(_, r) => <ShowButton hideText aria-label={t('buttons.show')} size="small" recordItemId={r.id} />} />
      </Table>
    </List>
  );
}
