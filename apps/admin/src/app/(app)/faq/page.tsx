'use client';

import { DeleteButton, EditButton, List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Space, Table, Tag } from 'antd';

interface Row { id: string; category: string; sort: number; question: string; translations: Record<string, unknown> }

export default function FaqList() {
  const t = useTranslate();
  const { tableProps } = useTable<Row>({ resource: 'faq', pagination: { mode: 'off' } });
  return (
    <List>
      <Table {...tableProps} rowKey="id">
        <Table.Column dataIndex="question" title={t('fields.question')} />
        <Table.Column<Row> dataIndex="category" title={t('fields.category')} render={(c) => <Tag>{t(`faqCategory.${c}`)}</Tag>} />
        <Table.Column<Row> dataIndex="translations" title={t('fields.locale')} render={(tr) => Object.keys(tr).join(', ').toUpperCase()} />
        <Table.Column dataIndex="sort" title={t('fields.sort')} />
        <Table.Column<Row>
          title={t('table.actions')}
          render={(_, r) => (
            <Space>
              <EditButton hideText aria-label={t('buttons.edit')} size="small" recordItemId={r.id} />
              <DeleteButton hideText aria-label={t('buttons.delete')} size="small" recordItemId={r.id} />
            </Space>
          )}
        />
      </Table>
    </List>
  );
}
