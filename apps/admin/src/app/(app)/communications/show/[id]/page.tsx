'use client';

import { Show } from '@refinedev/antd';
import { useTranslate } from '@refinedev/core';
import {
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  List as AntList,
  Popconfirm,
  Row,
  Space,
  Tag,
  Typography,
} from 'antd';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { MessageThread, type Msg } from '@/components/OrderMessages';
import { StatusTag } from '@/components/StatusTag';
import { WithdrawalPanel, type WithdrawalThread } from '@/components/WithdrawalPanel';
import { dateTime, euro } from '@/lib/format';
import { http } from '@/providers/http';

interface OrderThread {
  id: string;
  number: string;
  status: string;
  totalCents: number;
  createdAt: string;
  allowedTransitions: string[];
  messages: Msg[];
}
interface InquiryThread {
  id: string;
  topic: string;
  status: string;
  orderNumber: string | null;
  createdAt: string;
  messages: Msg[];
}
interface Thread {
  email: string;
  name: string | null;
  locale: string;
  customer: { id: string; phone: string | null; createdAt: string } | null;
  orders: OrderThread[];
  inquiries: InquiryThread[];
  withdrawals: Array<WithdrawalThread & { messages: Msg[] }>;
  general: Msg[];
}

type Selected = { kind: 'order' | 'inquiry' | 'withdrawal'; id: string } | { kind: 'general' };

/** All conversations with one customer; each order and each inquiry is handled separately. */
export default function CommunicationShow() {
  const t = useTranslate();
  const { message } = App.useApp();
  const params = useParams<{ id: string }>();
  const email = decodeURIComponent(params.id);
  const base = `/admin/communications/${encodeURIComponent(email)}`;
  const [data, setData] = useState<Thread | null>(null);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState<Selected | null>(null);
  const [prefill, setPrefill] = useState<{ text: string; nonce: number } | undefined>();

  const load = useCallback(async () => {
    try {
      const { data: d } = await http<Thread>(base);
      setData(d);
      const openWd = d.withdrawals.find((w) => !w.processedAt);
      setSel(
        (cur) =>
          cur ??
          (openWd
            ? { kind: 'withdrawal', id: openWd.id }
            : d.orders[0]
              ? { kind: 'order', id: d.orders[0].id }
              : d.inquiries[0]
                ? { kind: 'inquiry', id: d.inquiries[0].id }
                : { kind: 'general' }),
      );
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [base, message]);

  useEffect(() => {
    void load();
    // replies imported from the mailbox show up without a manual refresh
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 60_000);
    return () => clearInterval(timer);
  }, [load]);

  const changeStatus = async (orderId: string, status: string) => {
    try {
      await http(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status, notify: true },
      });
      message.success(t('notifications.success'));
      await load();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const order = sel?.kind === 'order' ? data?.orders.find((o) => o.id === sel.id) : undefined;
  const inquiry =
    sel?.kind === 'inquiry' ? data?.inquiries.find((i) => i.id === sel.id) : undefined;
  const withdrawal =
    sel?.kind === 'withdrawal' ? data?.withdrawals.find((w) => w.id === sel.id) : undefined;
  const isSel = (s: Selected) => JSON.stringify(s) === JSON.stringify(sel);
  const itemStyle = (active: boolean) => ({
    cursor: 'pointer',
    paddingInline: 12,
    borderRadius: 8,
    background: active ? '#f6e4d4' : undefined,
  });

  return (
    <Show
      isLoading={loading}
      canEdit={false}
      canDelete={false}
      title={data ? data.name || data.email : t('resources.communications')}
    >
      {data && (
        <Row gutter={24}>
          <Col xs={24} lg={8}>
            <Descriptions column={1} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label={t('fields.email')}>{data.email}</Descriptions.Item>
              <Descriptions.Item label={t('fields.locale')}>
                {data.locale.toUpperCase()}
              </Descriptions.Item>
              {data.customer && (
                <Descriptions.Item label={t('resources.customers')}>
                  <Link href={`/customers/show/${data.customer.id}`}>{t('comms.account')}</Link>
                </Descriptions.Item>
              )}
            </Descriptions>

            <Card size="small" title={t('resources.orders')} style={{ marginBottom: 16 }}>
              {data.orders.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <AntList
                  dataSource={data.orders}
                  renderItem={(o) => (
                    <AntList.Item
                      style={itemStyle(isSel({ kind: 'order', id: o.id }))}
                      onClick={() => setSel({ kind: 'order', id: o.id })}
                    >
                      <Space direction="vertical" size={0} style={{ width: '100%' }}>
                        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                          <Typography.Text strong>{o.number}</Typography.Text>
                          <StatusTag status={o.status} />
                        </Space>
                        <Typography.Text type="secondary">
                          {dateTime(o.createdAt)} · {euro(o.totalCents)} ·{' '}
                          {t('comms.messageCount', { count: o.messages.length })}
                        </Typography.Text>
                      </Space>
                    </AntList.Item>
                  )}
                />
              )}
            </Card>

            {data.withdrawals.length > 0 && (
              <Card size="small" title={t('resources.withdrawals')} style={{ marginBottom: 16 }}>
                <AntList
                  dataSource={data.withdrawals}
                  renderItem={(w) => (
                    <AntList.Item
                      style={itemStyle(isSel({ kind: 'withdrawal', id: w.id }))}
                      onClick={() => {
                        setPrefill(undefined);
                        setSel({ kind: 'withdrawal', id: w.id });
                      }}
                    >
                      <Space direction="vertical" size={0} style={{ width: '100%' }}>
                        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                          <Typography.Text strong>{w.orderNumber}</Typography.Text>
                          <StatusTag status={w.processedAt ? 'CLOSED' : 'OPEN'} />
                        </Space>
                        <Typography.Text type="secondary">
                          {dateTime(w.receivedAt)} ·{' '}
                          {t('comms.messageCount', { count: w.messages.length })}
                        </Typography.Text>
                      </Space>
                    </AntList.Item>
                  )}
                />
              </Card>
            )}

            <Card size="small" title={t('resources.inquiries')} style={{ marginBottom: 16 }}>
              {data.inquiries.length === 0 ? (
                <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
              ) : (
                <AntList
                  dataSource={data.inquiries}
                  renderItem={(i) => (
                    <AntList.Item
                      style={itemStyle(isSel({ kind: 'inquiry', id: i.id }))}
                      onClick={() => setSel({ kind: 'inquiry', id: i.id })}
                    >
                      <Space direction="vertical" size={0} style={{ width: '100%' }}>
                        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                          <Typography.Text strong>{t(`topics.${i.topic}`)}</Typography.Text>
                          <StatusTag status={i.status} />
                        </Space>
                        <Typography.Text type="secondary">{dateTime(i.createdAt)}</Typography.Text>
                      </Space>
                    </AntList.Item>
                  )}
                />
              )}
            </Card>

            <Card size="small">
              <div
                style={itemStyle(isSel({ kind: 'general' }))}
                onClick={() => setSel({ kind: 'general' })}
              >
                <Space style={{ justifyContent: 'space-between', width: '100%', paddingBlock: 8 }}>
                  <Typography.Text strong>{t('comms.general')}</Typography.Text>
                  <Tag>{data.general.length}</Tag>
                </Space>
              </div>
            </Card>
          </Col>

          <Col xs={24} lg={16}>
            {order && (
              <>
                <Card
                  size="small"
                  style={{ marginBottom: 16 }}
                  title={
                    <Space>
                      {order.number}
                      <StatusTag status={order.status} />
                    </Space>
                  }
                  extra={<Link href={`/orders/show/${order.id}`}>{t('comms.openOrder')}</Link>}
                >
                  {order.allowedTransitions.length === 0 ? (
                    <Typography.Text type="secondary">{t('orders.noTransitions')}</Typography.Text>
                  ) : (
                    <Space wrap>
                      {order.allowedTransitions.map((s) => (
                        <Popconfirm
                          key={s}
                          title={t('comms.confirmStatus', {
                            number: order.number,
                            status: t(`status.${s}`),
                          })}
                          onConfirm={() => changeStatus(order.id, s)}
                        >
                          <Button
                            size="small"
                            danger={s === 'CANCELLED'}
                            type={s === 'CANCELLED' ? 'default' : 'primary'}
                          >
                            {t('orders.setStatus', { status: t(`status.${s}`) })}
                          </Button>
                        </Popconfirm>
                      ))}
                    </Space>
                  )}
                </Card>
                <MessageThread
                  key={order.id}
                  title={t('comms.orderThread', { number: order.number })}
                  hint={t('orders.messages.hint')}
                  initial={order.messages}
                  postUrl={`/admin/orders/${order.id}/messages`}
                  onChange={() => void load()}
                />
              </>
            )}
            {inquiry && (
              <MessageThread
                key={inquiry.id}
                title={
                  <Space>
                    {t(`topics.${inquiry.topic}`)}
                    {inquiry.orderNumber && <Tag>{inquiry.orderNumber}</Tag>}
                  </Space>
                }
                hint={t('comms.inquiryHint')}
                initial={inquiry.messages}
                postUrl={`${base}/messages`}
                postExtra={{ inquiryId: inquiry.id }}
                onChange={() => void load()}
              />
            )}
            {withdrawal && (
              <>
                <WithdrawalPanel
                  w={withdrawal}
                  onChanged={() => void load()}
                  onTemplate={(text) => setPrefill({ text, nonce: Date.now() })}
                />
                <MessageThread
                  key={withdrawal.id}
                  title={t('wd.thread', { number: withdrawal.orderNumber })}
                  hint={t('wd.hint')}
                  initial={withdrawal.messages}
                  postUrl={`${base}/messages`}
                  postExtra={{ withdrawalId: withdrawal.id }}
                  prefill={prefill}
                  onChange={() => void load()}
                />
              </>
            )}
            {sel?.kind === 'general' && (
              <MessageThread
                key="general"
                title={t('comms.general')}
                hint={t('comms.generalHint')}
                initial={data.general}
                postUrl={`${base}/messages`}
                onChange={() => void load()}
              />
            )}
          </Col>
        </Row>
      )}
    </Show>
  );
}
