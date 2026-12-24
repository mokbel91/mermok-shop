'use client';

import { DeleteButton, EditButton, List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Space, Table, Tag } from 'antd';
import { dateTime } from '@/lib/format';

interface Row { id: string; key: string; title: string; updatedAt: string; translations: Array<{ locale: string; slug: string }> }

/** required pages: edit only, no delete (the API refuses it too) */
const LEGAL_PAGE_KEYS = ['impressum', 'datenschutz', 'agb', 'widerrufsbelehrung', 'versand', 'barrierefreiheit'];

export default function PageList() {
  const t = useTranslate();
  const { tableProps } = useTable<Row>({ resource: 'pages', pagination: { mode: 'off' } });
  return (
    <List>
      <Table {...tableProps} rowKey="id">
        <Table.Column dataIndex="title" title={t('fields.title')} />
        <Table.Column dataIndex="key" title={t('fields.key')} />
        <Table.Column<Row>
          dataIndex="translations"
          title={t('fields.slug')}
          render={(tr: Row['translations']) => (
            <Space wrap>
              {tr.map((x) => (
                <Tag key={x.locale}>
                  {x.locale}: /{x.slug}
                </Tag>
              ))}
            </Space>
          )}
        />
        <Table.Column<Row> dataIndex="updatedAt" title={t('fields.updatedAt')} render={(v) => dateTime(v)} />
        <Table.Column<Row>
          title={t('table.actions')}
          render={(_, r) => (
            <Space>
              <EditButton hideText aria-label={t('buttons.edit')} size="small" recordItemId={r.id} />
              {!LEGAL_PAGE_KEYS.includes(r.key) && <DeleteButton hideText aria-label={t('buttons.delete')} size="small" recordItemId={r.id} />}
            </Space>
          )}
        />
      </Table>
    </List>
  );
}
