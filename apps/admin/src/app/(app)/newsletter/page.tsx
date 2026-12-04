'use client';

import { List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Table, Tag } from 'antd';
import { dateTime } from '@/lib/format';

interface Row {
  id: string;
  email: string;
  locale: string;
  confirmedAt: string | null;
  createdAt: string;
}

export default function NewsletterList() {
  const t = useTranslate();
  const { tableProps } = useTable<Row>({ resource: 'newsletter' });
  return (
    <List canCreate={false}>
      <Table {...tableProps} rowKey="id">
        <Table.Column dataIndex="email" title={t('fields.email')} />
        <Table.Column<Row> dataIndex="locale" title={t('fields.locale')} render={(l: string) => l.toUpperCase()} />
        <Table.Column<Row>
          dataIndex="confirmedAt"
          title={t('fields.confirmedAt')}
          render={(v) => (v ? dateTime(v) : <Tag color="gold">–</Tag>)}
        />
        <Table.Column<Row> dataIndex="createdAt" title={t('fields.createdAt')} sorter render={(v) => dateTime(v)} />
      </Table>
    </List>
  );
}
