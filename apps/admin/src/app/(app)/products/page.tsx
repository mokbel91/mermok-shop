'use client';

import { CreateButton, DeleteButton, EditButton, List, useSelect, useTable } from '@refinedev/antd';
import { useTranslate, type CrudFilters } from '@refinedev/core';
import { Avatar, Input, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import { euro } from '@/lib/format';
import { StatusTag } from '@/components/StatusTag';

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
  status: string;
  featured: boolean;
  categoryName: string | null;
  images: Array<{ url: string }>;
  missingLocales: string[];
}

export default function ProductList() {
  const t = useTranslate();
  const { tableProps, setFilters, filters } = useTable<ProductRow>({
    resource: 'products',
    pagination: { pageSize: 20 },
    sorters: { initial: [{ field: 'sort', order: 'asc' }] },
    syncWithLocation: true,
  });
  const { selectProps: categorySelect } = useSelect({ resource: 'categories', optionLabel: 'name', optionValue: 'id', pagination: { mode: 'off' } });

  const current = (field: string) => (filters as CrudFilters).find((f) => 'field' in f && f.field === field)?.value;
  const setFilter = (field: string, value: unknown) => setFilters([{ field, operator: 'eq', value }], 'merge');

  return (
    <List headerButtons={<CreateButton />}>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder={t('products.search')}
          defaultValue={current('q') as string | undefined}
          onSearch={(v) => setFilter('q', v)}
          style={{ width: 260 }}
        />
        <Select
          allowClear
          placeholder={t('fields.status')}
          style={{ width: 170 }}
          value={current('status') as string | undefined}
          onChange={(v) => setFilter('status', v)}
          options={['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((s) => ({ value: s, label: t(`status.${s}`) }))}
        />
        <Select
          options={categorySelect.options}
          allowClear
          placeholder={t('fields.category')}
          style={{ width: 200 }}
          value={current('categoryId') as string | undefined}
          onChange={(v) => setFilter('categoryId', v)}
        />
        <Space>
          <Switch checked={current('lowStock') === 'true'} onChange={(v) => setFilter('lowStock', v ? 'true' : undefined)} />
          {t('products.lowStockOnly')}
        </Space>
      </Space>
      <Table {...tableProps} rowKey="id">
        <Table.Column<ProductRow>
          dataIndex="images"
          width={64}
          render={(imgs: ProductRow['images']) => <Avatar shape="square" size={48} src={imgs[0]?.url} />}
        />
        <Table.Column<ProductRow>
          dataIndex="name"
          title={t('fields.name')}
          render={(name, r) => (
            <Space direction="vertical" size={0}>
              <Typography.Text strong>{name}</Typography.Text>
              <Typography.Text type="secondary">{r.sku}</Typography.Text>
              {r.missingLocales.length > 0 && <Tag color="orange">{t('dashboard.missing', { locales: r.missingLocales.join(', ').toUpperCase() })}</Tag>}
            </Space>
          )}
        />
        <Table.Column dataIndex="categoryName" title={t('fields.category')} />
        <Table.Column<ProductRow> dataIndex="priceCents" title={t('fields.price')} sorter render={(v) => euro(v)} />
        <Table.Column<ProductRow>
          dataIndex="stock"
          title={t('fields.stock')}
          sorter
          render={(v: number) => <Tag color={v === 0 ? 'red' : v <= 3 ? 'orange' : 'default'}>{v}</Tag>}
        />
        <Table.Column<ProductRow> dataIndex="status" title={t('fields.status')} render={(v) => <StatusTag status={v} />} />
        <Table.Column<ProductRow> dataIndex="featured" title={t('fields.featured')} render={(v) => (v ? '★' : '')} />
        <Table.Column<ProductRow>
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
