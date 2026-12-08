'use client';

import { useTranslate } from '@refinedev/core';
import { SaveOutlined, SendOutlined } from '@ant-design/icons';
import { App, Button, Card, Empty, Input, Space, Tag, Typography } from 'antd';
import { useEffect, useState, type ReactNode } from 'react';
import { http } from '@/providers/http';

export interface Msg {
  id: string;
  direction: 'OUT' | 'IN';
  body: string;
  subject?: string | null;
  source?: string;
  createdAt: string;
  user: { name: string } | null;
}

/**
 * One conversation thread (order, inquiry or general) with the composer.
 * "Send" e-mails the customer – the recipient is resolved by the API from the database, never typed here.
 */
export function MessageThread({
  title,
  hint,
  loadUrl,
  postUrl,
  postExtra,
  initial,
  extra,
  onChange,
  bordered = true,
  prefill,
}: {
  title: ReactNode;
  hint?: ReactNode;
  /** GET endpoint for the messages; omit when `initial` is given and kept fresh by the parent. */
  loadUrl?: string;
  postUrl: string;
  postExtra?: Record<string, unknown>;
  initial?: Msg[];
  extra?: ReactNode;
  onChange?: () => void;
  bordered?: boolean;
  /** Text to put into the composer (e.g. a reply template); a new nonce replaces the current draft. */
  prefill?: { text: string; nonce: number };
}) {
  const t = useTranslate();
  const { message } = App.useApp();
  const [items, setItems] = useState<Msg[]>(initial ?? []);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!loadUrl) return;
    try {
      const { data } = await http<Msg[]>(loadUrl);
      setItems(data);
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  useEffect(() => {
    if (initial) setItems(initial);
    else void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadUrl, initial]);

  useEffect(() => {
    if (prefill) setText(prefill.text);
  }, [prefill]);

  const add = async (direction: 'OUT' | 'IN') => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      const { data } = await http<Msg>(postUrl, {
        method: 'POST',
        body: { ...postExtra, direction, body: text.trim() },
      });
      setText('');
      if (loadUrl) await load();
      else setItems((prev) => [...prev, data]);
      onChange?.();
      message.success(t(direction === 'OUT' ? 'orders.messages.sent' : 'orders.messages.saved'));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title={title} extra={extra} style={{ marginBottom: 24 }} bordered={bordered}>
      {hint && <Typography.Paragraph type="secondary">{hint}</Typography.Paragraph>}
      {items.length === 0 && (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('orders.messages.empty')} />
      )}
      <Space direction="vertical" size={10} style={{ width: '100%', marginBottom: 16 }}>
        {items.map((m) => (
          <div
            key={m.id}
            style={{
              border: '1px solid #e6d6c8',
              borderRadius: 10,
              padding: '10px 14px',
              background: m.direction === 'OUT' ? '#fbf7f2' : '#fff',
              marginInlineStart: m.direction === 'OUT' ? 32 : 0,
              marginInlineEnd: m.direction === 'OUT' ? 0 : 32,
            }}
          >
            <Space size={8} wrap>
              <Tag color={m.direction === 'OUT' ? 'gold' : 'blue'}>
                {t(
                  m.direction === 'OUT'
                    ? 'orders.messages.fromShop'
                    : 'orders.messages.fromCustomer',
                )}
              </Tag>
              {m.source && m.source !== 'ADMIN' && (
                <Tag>{t(`comms.source.${m.source}`, m.source)}</Tag>
              )}
              <Typography.Text type="secondary">
                {new Date(m.createdAt).toLocaleString()}
                {m.user ? ` · ${m.user.name}` : ''}
              </Typography.Text>
            </Space>
            {m.subject && m.source === 'EMAIL' && (
              <div style={{ marginTop: 6 }}>
                <Typography.Text strong>{m.subject}</Typography.Text>
              </div>
            )}
            <div style={{ whiteSpace: 'pre-wrap', marginTop: 6 }} dir="auto">
              {m.body}
            </div>
          </div>
        ))}
      </Space>
      <Input.TextArea
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('orders.messages.placeholder')}
        maxLength={5000}
      />
      <Space style={{ marginTop: 12 }} wrap>
        <Button
          type="primary"
          icon={<SendOutlined />}
          loading={busy}
          disabled={!text.trim()}
          onClick={() => void add('OUT')}
        >
          {t('orders.messages.send')}
        </Button>
        <Button
          icon={<SaveOutlined />}
          disabled={busy || !text.trim()}
          onClick={() => void add('IN')}
        >
          {t('orders.messages.saveReply')}
        </Button>
      </Space>
    </Card>
  );
}

/** Questions to the customer (and their answers) about one order only. */
export function OrderMessages({ orderId, extra }: { orderId: string; extra?: ReactNode }) {
  const t = useTranslate();
  return (
    <MessageThread
      title={t('orders.messages.title')}
      hint={t('orders.messages.hint')}
      loadUrl={`/admin/orders/${orderId}/messages`}
      postUrl={`/admin/orders/${orderId}/messages`}
      extra={extra}
    />
  );
}
