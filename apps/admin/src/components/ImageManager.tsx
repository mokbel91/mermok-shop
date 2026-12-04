'use client';

import { useList, useTranslate } from '@refinedev/core';
import { App, Button, Card, Image, Input, Modal, Space, Typography, Upload } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PictureOutlined, UploadOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { http } from '@/providers/http';

export interface AdminMedia {
  id: string;
  url: string;
  width: number;
  height: number;
  alt: Record<string, string>;
}

/** Ordered image list: upload (with alt text per locale), pick from library, reorder, remove. */
export function ImageManager({ value, onChange }: { value: AdminMedia[]; onChange: (v: AdminMedia[]) => void }) {
  const t = useTranslate();
  const { message } = App.useApp();
  const [alt, setAlt] = useState<Record<string, string>>({});
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const library = useList<AdminMedia>({ resource: 'media', pagination: { pageSize: 60 }, queryOptions: { enabled: picking } });

  const move = (i: number, dir: -1 | 1) => {
    const next = [...value];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div>
      <Space wrap align="start" style={{ marginBottom: 12 }}>
        {value.map((m, i) => (
          <Card key={m.id} size="small" style={{ width: 150 }} cover={<Image src={m.url} alt={m.alt?.de ?? ''} height={120} style={{ objectFit: 'cover' }} />}>
            <Space size={4}>
              <Button size="small" icon={<ArrowUpOutlined rotate={-90} />} aria-label={t('products.moveUp')} disabled={i === 0} onClick={() => move(i, -1)} />
              <Button size="small" icon={<ArrowDownOutlined rotate={-90} />} aria-label={t('products.moveDown')} disabled={i === value.length - 1} onClick={() => move(i, 1)} />
              <Button size="small" danger icon={<DeleteOutlined />} aria-label={t('products.remove')} onClick={() => onChange(value.filter((x) => x.id !== m.id))} />
            </Space>
            {i === 0 && <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11 }}>★</Typography.Text>}
          </Card>
        ))}
      </Space>
      <Space direction="vertical" style={{ width: '100%' }}>
        <Space wrap>
          {(['de', 'en', 'ar'] as const).map((l) => (
            <Input
              key={l}
              dir={l === 'ar' ? 'rtl' : 'ltr'}
              addonBefore={`${t('fields.alt')} ${l.toUpperCase()}`}
              value={alt[l] ?? ''}
              onChange={(e) => setAlt((a) => ({ ...a, [l]: e.target.value }))}
              style={{ width: 280 }}
            />
          ))}
        </Space>
        <Space>
          <Upload
            accept="image/jpeg,image/png,image/webp,image/avif"
            showUploadList={false}
            customRequest={async ({ file, onSuccess, onError }) => {
              setUploading(true);
              try {
                const fd = new FormData();
                fd.append('file', file as Blob);
                for (const [l, v] of Object.entries(alt)) if (v) fd.append(`alt_${l}`, v);
                const { data } = await http<AdminMedia>('/admin/media', { method: 'POST', formData: fd });
                onChange([...value, data]);
                setAlt({});
                onSuccess?.(data);
              } catch (e) {
                message.error((e as Error).message ?? 'Upload failed');
                onError?.(e as Error);
              } finally {
                setUploading(false);
              }
            }}
          >
            <Button icon={<UploadOutlined />} loading={uploading}>
              {t('products.upload')}
            </Button>
          </Upload>
          <Button icon={<PictureOutlined />} onClick={() => setPicking(true)}>
            {t('products.pickExisting')}
          </Button>
          <Typography.Text type="secondary">{t('common.uploadHint')}</Typography.Text>
        </Space>
      </Space>
      <Modal open={picking} onCancel={() => setPicking(false)} footer={null} width={860} title={t('products.pickExisting')}>
        <Space wrap>
          {(library.data?.data ?? []).map((m) => {
            const chosen = value.some((v) => v.id === m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => !chosen && onChange([...value, m])}
                style={{ padding: 0, border: chosen ? '3px solid #b8723f' : '1px solid #e6d6c8', borderRadius: 8, overflow: 'hidden', cursor: chosen ? 'default' : 'pointer', background: '#fff' }}
                aria-pressed={chosen}
                aria-label={m.alt?.de || m.id}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt="" width={120} height={120} style={{ objectFit: 'cover', display: 'block' }} />
              </button>
            );
          })}
        </Space>
      </Modal>
    </div>
  );
}
