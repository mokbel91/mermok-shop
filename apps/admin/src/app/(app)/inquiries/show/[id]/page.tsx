'use client';

import { Show } from '@refinedev/antd';
import { useShow, useTranslate, useUpdate } from '@refinedev/core';
import { Descriptions, Select, Typography } from 'antd';
import Link from 'next/link';
import { MessageThread, type Msg } from '@/components/OrderMessages';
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
  messages: Msg[];
}

export default function InquiryShow() {
  const t = useTranslate();
  const { query } = useShow<Inquiry>({ resource: 'inquiries' });
  const refetch = () => void query.refetch();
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
            <Link href={`/communications/show/${encodeURIComponent(i.email)}`}>{i.email}</Link>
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
      {i && (
        <div style={{ marginTop: 24 }}>
          <MessageThread
            title={t('orders.messages.title')}
            hint={t('comms.inquiryHint')}
            initial={i.messages.filter((m, idx) => !(idx === 0 && m.source === 'WEBSITE'))}
            postUrl={`/admin/communications/${encodeURIComponent(i.email)}/messages`}
            postExtra={{ inquiryId: i.id }}
            onChange={refetch}
          />
        </div>
      )}
    </Show>
  );
}
