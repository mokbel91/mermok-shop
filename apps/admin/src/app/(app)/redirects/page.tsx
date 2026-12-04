'use client';

import { DeleteButton, EditButton, List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Space, Table } from 'antd';

interface Row { id: string; fromPath: string; toPath: string; statusCode: number }

export default function RedirectList() {
  const t = useTranslate();
  const { tableProps } = useTable<Row>({ resource: 'redirects' });
  return (
    <List>
      <Table {...tableProps} rowKey="id">
        <Table.Column dataIndex="fromPath" title={t('fields.fromPath')} />
        <Table.Column dataIndex="toPath" title={t('fields.toPath')} />
        <Table.Column dataIndex="statusCode" title={t('fields.statusCode')} />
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
