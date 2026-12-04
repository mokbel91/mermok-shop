'use client';

import { Show } from '@refinedev/antd';
import { useShow, useTranslate, useUpdate } from '@refinedev/core';
import { Descriptions, Select, Typography } from 'antd';
import { dateTime } from '@/lib/format';

interface Inquiry {
  id: string;
  topic: string;
  status: string;
  name: string;
  email: string;
  orderNumber: string | null;
  message: string;
  locale: string;
  createdAt: string;
}

export default function InquiryShow() {
  const t = useTranslate();
  const { query } = useShow<Inquiry>({ resource: 'inquiries' });
  const { mutate } = useUpdate();
  const i = query.data?.data;
  return (
    <Show isLoading={query.isLoading} canEdit={false} canDelete={false}>
      {i && (
        <Descriptions column={1} bordered>
          <Descriptions.Item label={t('fields.status')}>
            <Select
              value={i.status}
              style={{ width: 180 }}
              onChange={(status) => mutate({ resource: 'inquiries', id: i.id, values: { status } })}
              options={['OPEN', 'ANSWERED', 'CLOSED'].map((s) => ({ value: s, label: t(`status.${s}`) }))}
            />
          </Descriptions.Item>
          <Descriptions.Item label={t('fields.topic')}>{t(`topics.${i.topic}`)}</Descriptions.Item>
          <Descriptions.Item label={t('fields.name')}>{i.name}</Descriptions.Item>
          <Descriptions.Item label={t('fields.email')}>
            <a href={`mailto:${i.email}`}>{i.email}</a>
          </Descriptions.Item>
          <Descriptions.Item label={t('fields.locale')}>{i.locale.toUpperCase()}</Descriptions.Item>
          {i.orderNumber && <Descriptions.Item label={t('fields.orderNumber')}>{i.orderNumber}</Descriptions.Item>}
          <Descriptions.Item label={t('fields.receivedAt')}>{dateTime(i.createdAt)}</Descriptions.Item>
          <Descriptions.Item label={t('fields.message')}>
            <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', margin: 0 }} dir="auto">
              {i.message}
            </Typography.Paragraph>
          </Descriptions.Item>
        </Descriptions>
      )}
    </Show>
  );
}
