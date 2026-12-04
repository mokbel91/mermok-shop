'use client';

import { DeleteButton, EditButton, List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Avatar, Space, Table } from 'antd';

interface Row { id: string; key: string; name: string; sort: number; productCount: number; image: { url: string } | null }

export default function CategoryList() {
  const t = useTranslate();
  const { tableProps } = useTable<Row>({ resource: 'categories', pagination: { mode: 'off' } });
  return (
    <List>
      <Table {...tableProps} rowKey="id">
        <Table.Column<Row> dataIndex="image" width={64} render={(img) => <Avatar shape="square" size={48} src={img?.url} />} />
        <Table.Column dataIndex="name" title={t('fields.name')} />
        <Table.Column dataIndex="key" title={t('fields.key')} />
        <Table.Column dataIndex="productCount" title={t('fields.productCount')} />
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
