'use client';

import { List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Input, Space, Table, Tag } from 'antd';
import { dateTime } from '@/lib/format';

interface Row {
  id: string;
  staffEmail: string | null;
  method: string;
  route: string;
  path: string;
  entityId: string | null;
  status: number;
  ip: string | null;
  createdAt: string;
}

const METHOD_COLOR: Record<string, string> = { POST: 'green', PUT: 'blue', PATCH: 'blue', DELETE: 'red' };

/** Who changed what in the admin, and when (read-only, administrators only). */
export default function AuditLogList() {
  const t = useTranslate();
  const { tableProps, setFilters } = useTable<Row>({ resource: 'audit-log', sorters: { initial: [{ field: 'createdAt', order: 'desc' }] } });
  return (
    <List canCreate={false}>
      <Space style={{ marginBottom: 16 }}>
        <Input.Search allowClear placeholder={t('audit.search')} style={{ width: 300 }} onSearch={(v) => setFilters([{ field: 'q', operator: 'eq', value: v }], 'replace')} />
      </Space>
      <Table {...tableProps} rowKey="id" size="small">
        <Table.Column<Row> dataIndex="createdAt" title={t('fields.createdAt')} render={(v) => dateTime(v)} />
        <Table.Column<Row> dataIndex="staffEmail" title={t('audit.staff')} />
        <Table.Column<Row> dataIndex="method" title={t('audit.action')} render={(m: string) => <Tag color={METHOD_COLOR[m]}>{m}</Tag>} />
        <Table.Column<Row> dataIndex="path" title={t('audit.path')} render={(p: string) => <code style={{ fontSize: 12 }}>{p}</code>} />
        <Table.Column<Row> dataIndex="status" title={t('audit.status')} render={(s: number) => <Tag color={s < 400 ? 'default' : 'red'}>{s}</Tag>} />
        <Table.Column<Row> dataIndex="ip" title="IP" />
      </Table>
    </List>
  );
}
