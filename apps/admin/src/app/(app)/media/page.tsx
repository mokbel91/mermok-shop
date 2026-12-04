'use client';

import { List } from '@refinedev/antd';
import { useDelete, useInvalidate, useList, useTranslate } from '@refinedev/core';
import { App, Button, Card, Col, Image, Input, Popconfirm, Row, Space, Typography } from 'antd';
import { DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { http } from '@/providers/http';
import { ImageManager, type AdminMedia } from '@/components/ImageManager';

interface Media extends AdminMedia {
  createdAt: string;
}

/** Media library: upload, edit alt text per locale, delete. */
export default function MediaPage() {
  const t = useTranslate();
  const { message } = App.useApp();
  const invalidate = useInvalidate();
  const { data } = useList<Media>({ resource: 'media', pagination: { pageSize: 120 } });
  const { mutate: remove } = useDelete();
  const [alts, setAlts] = useState<Record<string, Record<string, string>>>({});

  const refresh = () => void invalidate({ resource: 'media', invalidates: ['list'] });

  const saveAlt = async (m: Media) => {
    await http(`/admin/media/${m.id}`, { method: 'PATCH', body: { alt: { ...m.alt, ...alts[m.id] } } });
    message.success(t('common.saved'));
    refresh();
  };

  return (
    <List>
      <Card style={{ marginBottom: 24 }}>
        <ImageManager value={[]} onChange={refresh} />
      </Card>
      <Row gutter={[16, 16]}>
        {(data?.data ?? []).map((m) => (
          <Col key={m.id} xs={24} sm={12} md={8} xl={6}>
            <Card cover={<Image src={m.url} alt={m.alt?.de ?? ''} height={180} style={{ objectFit: 'cover' }} />} size="small">
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {m.width}×{m.height}
              </Typography.Text>
              <Space direction="vertical" style={{ width: '100%', marginTop: 8 }}>
                {(['de', 'en', 'ar'] as const).map((l) => (
                  <Input
                    key={l}
                    size="small"
                    dir={l === 'ar' ? 'rtl' : 'ltr'}
                    addonBefore={l.toUpperCase()}
                    defaultValue={m.alt?.[l] ?? ''}
                    aria-label={`${t('fields.alt')} ${l}`}
                    onChange={(e) => setAlts((a) => ({ ...a, [m.id]: { ...a[m.id], [l]: e.target.value } }))}
                  />
                ))}
                <Space>
                  <Button size="small" icon={<SaveOutlined />} disabled={!alts[m.id]} onClick={() => void saveAlt(m)}>
                    {t('buttons.save')}
                  </Button>
                  <Popconfirm title={t('buttons.confirm')} onConfirm={() => remove({ resource: 'media', id: m.id })}>
                    <Button size="small" danger icon={<DeleteOutlined />} aria-label={t('buttons.delete')} />
                  </Popconfirm>
                </Space>
              </Space>
            </Card>
          </Col>
        ))}
      </Row>
    </List>
  );
}
