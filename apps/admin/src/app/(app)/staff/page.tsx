'use client';

import { DeleteButton, EditButton, List, useTable } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import { Space, Table, Tag } from 'antd';
import { dateTime } from '@/lib/format';

interface Row { id: string; email: string; name: string; role: string; locale: string; active: boolean; createdAt: string }

export default function StaffList() {
  const t = useTranslate();
  const { tableProps } = useTable<Row>({ resource: 'staff' });
  return (
    <List>
      <Table {...tableProps} rowKey="id">
        <Table.Column dataIndex="name" title={t('fields.name')} />
        <Table.Column dataIndex="email" title={t('fields.email')} />
        <Table.Column<Row> dataIndex="role" title={t('fields.role')} render={(r) => <Tag color="#b8723f">{t(`roles.${r}`)}</Tag>} />
        <Table.Column<Row> dataIndex="locale" title={t('fields.locale')} render={(l) => l.toUpperCase()} />
        <Table.Column<Row> dataIndex="active" title={t('fields.active')} render={(a) => (a ? t('common.yes') : t('common.no'))} />
        <Table.Column<Row> dataIndex="createdAt" title={t('fields.createdAt')} render={(v) => dateTime(v)} />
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
