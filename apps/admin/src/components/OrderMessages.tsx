'use client';

import { useTranslate } from '@refinedev/core';
import { SaveOutlined, SendOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Empty, Input, Space, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import { http } from '@/providers/http';

interface Msg {
  id: string;
  direction: 'OUT' | 'IN';
  body: string;
  createdAt: string;
  user: { name: string } | null;
}

/** Questions to the customer (and their answers) about an order, before payment details are sent. */
export function OrderMessages({ orderId }: { orderId: string }) {
  const t = useTranslate();
  const { message } = App.useApp();
  const [items, setItems] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const load = async () => {
    try {
      const { data } = await http<Msg[]>(`/admin/orders/${orderId}/messages`);
      setItems(data);
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const add = async (direction: 'OUT' | 'IN') => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const { data } = await http<{ emailError?: string }>(`/admin/orders/${orderId}/messages`, { method: 'POST', body: { direction, body: text.trim() } });
      setText('');
      await load();
      if (data.emailError) setFailure(data.emailError);
      else {
        setFailure(null);
        message.success(t(direction === 'OUT' ? 'orders.messages.sent' : 'orders.messages.saved'));
      }
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title={t('orders.messages.title')} style={{ marginBottom: 24 }}>
      <Typography.Paragraph type="secondary">{t('orders.messages.hint')}</Typography.Paragraph>
      {failure && <Alert type="error" showIcon closable onClose={() => setFailure(null)} style={{ marginBottom: 16 }} message={t('orders.messages.sendFailed', { error: failure })} />}
      {items.length === 0 && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('orders.messages.empty')} />}
      <Space direction="vertical" size={10} style={{ width: '100%', marginBottom: 16 }}>
        {items.map((m) => (
          <div
            key={m.id}
            style={{
              border: '1px solid #e6d6c8',
              borderRadius: 10,
              padding: '10px 14px',
              background: m.direction === 'OUT' ? '#fbf7f2' : '#fff',
            }}
          >
            <Space size={8} wrap>
              <Tag color={m.direction === 'OUT' ? 'gold' : 'blue'}>{t(m.direction === 'OUT' ? 'orders.messages.fromShop' : 'orders.messages.fromCustomer')}</Tag>
              <Typography.Text type="secondary">
                {new Date(m.createdAt).toLocaleString()}
                {m.user ? ` · ${m.user.name}` : ''}
              </Typography.Text>
            </Space>
            <div style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>{m.body}</div>
          </div>
        ))}
      </Space>
      <Input.TextArea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('orders.messages.placeholder')} maxLength={5000} />
      <Space style={{ marginTop: 12 }} wrap>
        <Button type="primary" icon={<SendOutlined />} loading={busy} disabled={!text.trim()} onClick={() => void add('OUT')}>
          {t('orders.messages.send')}
        </Button>
        <Button icon={<SaveOutlined />} disabled={busy || !text.trim()} onClick={() => void add('IN')}>
          {t('orders.messages.saveReply')}
        </Button>
      </Space>
    </Card>
  );
}
