'use client';

import { Show } from '@refinedev/antd';
import { useCustomMutation, useShow, useTranslate, useUpdate } from '@refinedev/core';
import { App, Button, Card, Checkbox, Col, Descriptions, Form, Input, Modal, Popconfirm, Row, Space, Table, Timeline, Typography } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import type { OrderItemSnapshot } from '@mermok/shared';
import { dateTime, euro } from '@/lib/format';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OrderMessages } from '@/components/OrderMessages';
import { StatusTag } from '@/components/StatusTag';

interface OrderDetail {
  id: string;
  number: string;
  status: string;
  email: string;
  locale: string;
  createdAt: string;
  deliveryMethod: string;
  subtotalCents: number;
  shippingCents: number;
  giftWrapCents: number;
  vatIncludedCents: number;
  totalCents: number;
  trackingNo: string | null;
  note: string | null;
  internalNote: string | null;
  items: OrderItemSnapshot[];
  shippingAddress: Record<string, string>;
  billingAddress: Record<string, string> | null;
  allowedTransitions: string[];
  events: Array<{ id: string; fromStatus: string | null; toStatus: string; note: string | null; createdAt: string; user: { name: string } | null }>;
  withdrawals: Array<{ id: string; receivedAt: string; processedAt: string | null; items: string | null }>;
  customer: { id: string } | null;
}

function Address({ a }: { a: Record<string, string> | null }) {
  if (!a) return <>–</>;
  return (
    <address style={{ fontStyle: 'normal', lineHeight: 1.6 }}>
      {a.company && (
        <>
          {a.company}
          <br />
        </>
      )}
      {a.vatId && (
        <>
          USt-IdNr. / VAT ID: {a.vatId}
          <br />
        </>
      )}
      {a.firstName} {a.lastName}
      <br />
      {a.street} {a.houseNumber}
      {a.addressLine2 && (
        <>
          <br />
          {a.addressLine2}
        </>
      )}
      <br />
      {a.postalCode} {a.city}, {a.country}
      {a.phone && (
        <>
          <br />
          {a.phone}
        </>
      )}
    </address>
  );
}

/** Order detail: items, addresses, totals, timeline, status workflow, notes (FR-45). */
export default function OrderShow() {
  const t = useTranslate();
  const { message } = App.useApp();
  const { query } = useShow<OrderDetail>({ resource: 'orders' });
  const o = query.data?.data;
  const [target, setTarget] = useState<string | null>(null);
  const [statusForm] = Form.useForm<{ note?: string; trackingNo?: string; notify: boolean }>();
  const [notesForm] = Form.useForm<{ internalNote?: string; trackingNo?: string }>();
  const { mutate: changeStatus, isLoading: changing } = useCustomMutation();
  const { mutate: purgeReq } = useCustomMutation();
  const router = useRouter();
  const { mutate: update, isLoading: savingNotes } = useUpdate();

  useEffect(() => {
    if (o) notesForm.setFieldsValue({ internalNote: o.internalNote ?? '', trackingNo: o.trackingNo ?? '' });
  }, [o, notesForm]);

  const submitStatus = (v: { note?: string; trackingNo?: string; notify: boolean }) => {
    if (!o || !target) return;
    changeStatus(
      { url: `/api/v1/admin/orders/${o.id}/status`, method: 'patch', values: { status: target, note: v.note || undefined, trackingNo: v.trackingNo || undefined, notify: v.notify } },
      {
        onSuccess: () => {
          message.success(t('orders.statusChanged'));
          setTarget(null);
          statusForm.resetFields();
          void query.refetch();
        },
      },
    );
  };

  return (
    <Show
      isLoading={query.isLoading}
      canEdit={false}
      canDelete={false}
      title={o ? `${o.number}` : undefined}
      headerButtons={
        o && (
          <Button icon={<PrinterOutlined />} href={`/print/orders/${o.id}`} target="_blank">
            {t('orders.packingSlip')}
          </Button>
        )
      }
    >
      {o && (
        <Row gutter={24}>
          <Col xs={24} xl={16}>
            <Card title={t('orders.changeStatus')} style={{ marginBottom: 24 }} extra={<StatusTag status={o.status} />}>
              {o.status === 'CANCELLED' && (
                <Popconfirm
                  title={t('orders.purgeTitle', { number: o.number })}
                  description={<div style={{ maxWidth: 320 }}>{t('orders.purgeText')}</div>}
                  okText={t('orders.purgeOk')}
                  okButtonProps={{ danger: true }}
                  cancelText={t('buttons.cancel')}
                  onConfirm={() =>
                    purgeReq(
                      { url: `/api/v1/admin/orders/${o.id}`, method: 'delete', values: {}, successNotification: false },
                      { onSuccess: () => router.push('/orders') },
                    )
                  }
                >
                  <Button danger style={{ marginBottom: 12 }}>
                    {t('orders.purge')}
                  </Button>
                </Popconfirm>
              )}
              {o.allowedTransitions.length === 0 ? (
                <Typography.Text type="secondary">{t('orders.noTransitions')}</Typography.Text>
              ) : (
                <Space wrap>
                  {o.allowedTransitions.map((s) => (
                    <Button key={s} danger={s === 'CANCELLED'} type={s === 'CANCELLED' ? 'default' : 'primary'} onClick={() => setTarget(s)}>
                      {t('orders.setStatus', { status: t(`status.${s}`) })}
                    </Button>
                  ))}
                </Space>
              )}
            </Card>

            <OrderMessages
              orderId={o.id}
              extra={<Link href={`/communications/show/${encodeURIComponent(o.email)}`}>{t('comms.allConversations')}</Link>}
            />
            <Card title={t('orders.items')} style={{ marginBottom: 24 }}>
              <Table dataSource={o.items} rowKey={(r) => `${r.sku}-${r.variantLabel ?? ''}`} pagination={false} size="small">
                <Table.Column<OrderItemSnapshot> dataIndex="sku" title={t('fields.sku')} />
                <Table.Column<OrderItemSnapshot>
                  dataIndex="name"
                  title={t('fields.name')}
                  render={(n, r) => (
                    <>
                      {n}
                      {r.variantLabel && <Typography.Text type="secondary"> · {r.variantLabel}</Typography.Text>}
                    </>
                  )}
                />
                <Table.Column<OrderItemSnapshot> dataIndex="quantity" title={t('orders.qty')} />
                <Table.Column<OrderItemSnapshot> dataIndex="unitPriceCents" title={t('orders.unitPrice')} render={(v) => euro(v)} />
                <Table.Column<OrderItemSnapshot> title={t('orders.lineTotal')} render={(_, r) => euro(r.unitPriceCents * r.quantity)} />
              </Table>
              <Descriptions column={1} size="small" style={{ marginTop: 16, maxWidth: 360, marginInlineStart: 'auto' }}>
                <Descriptions.Item label={t('fields.subtotal')}>{euro(o.subtotalCents)}</Descriptions.Item>
                <Descriptions.Item label={`${t('fields.shipping')} (${o.deliveryMethod})`}>{euro(o.shippingCents)}</Descriptions.Item>
                {o.giftWrapCents > 0 && <Descriptions.Item label={t('fields.giftWrap')}>{euro(o.giftWrapCents)}</Descriptions.Item>}
                <Descriptions.Item label={<b>{t('fields.total')}</b>}>
                  <b>{euro(o.totalCents)}</b>
                </Descriptions.Item>
                <Descriptions.Item label={t('fields.vat')}>{euro(o.vatIncludedCents)}</Descriptions.Item>
              </Descriptions>
            </Card>

            <Row gutter={24}>
              <Col xs={24} md={12}>
                <Card title={t('fields.shippingAddress')} style={{ marginBottom: 24 }}>
                  <Address a={o.shippingAddress} />
                  <p style={{ marginTop: 12 }}>
                    <a href={`mailto:${o.email}`}>{o.email}</a> · {o.locale.toUpperCase()}
                  </p>
                </Card>
              </Col>
              <Col xs={24} md={12}>
                <Card title={t('fields.billingAddress')} style={{ marginBottom: 24 }}>
                  <Address a={o.billingAddress ?? o.shippingAddress} />
                </Card>
              </Col>
            </Row>
            {o.note && (
              <Card title={t('fields.customerNote')} style={{ marginBottom: 24 }}>
                <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', margin: 0 }} dir="auto">
                  {o.note}
                </Typography.Paragraph>
              </Card>
            )}
          </Col>

          <Col xs={24} xl={8}>
            <Card title={t('fields.internalNote')} style={{ marginBottom: 24 }}>
              <Form
                form={notesForm}
                layout="vertical"
                onFinish={(v) => update({ resource: 'orders', id: o.id, values: v }, { onSuccess: () => void query.refetch() })}
              >
                <Form.Item name="trackingNo" label={t('fields.trackingNo')}>
                  <Input />
                </Form.Item>
                <Form.Item name="internalNote" label={t('fields.internalNote')}>
                  <Input.TextArea rows={4} />
                </Form.Item>
                <Button htmlType="submit" loading={savingNotes}>
                  {t('orders.saveNotes')}
                </Button>
              </Form>
            </Card>
            <Card title={t('orders.timeline')} style={{ marginBottom: 24 }}>
              <Timeline
                items={o.events.map((e) => ({
                  color: e.toStatus === 'CANCELLED' ? 'red' : '#b8723f',
                  children: (
                    <>
                      <StatusTag status={e.toStatus} /> <Typography.Text type="secondary">{dateTime(e.createdAt)}</Typography.Text>
                      <div style={{ fontSize: 12 }}>{e.user?.name ?? t('orders.system')}</div>
                      {e.note && <div>{e.note}</div>}
                    </>
                  ),
                }))}
              />
            </Card>
            {o.withdrawals.length > 0 && (
              <Card title={t('orders.withdrawals')}>
                {o.withdrawals.map((w) => (
                  <p key={w.id}>
                    {dateTime(w.receivedAt)} – {w.processedAt ? t('fields.processed') : t('status.OPEN')}
                    {w.items && <span> · {w.items}</span>}
                  </p>
                ))}
              </Card>
            )}
          </Col>
        </Row>
      )}

      <Modal
        open={!!target}
        title={target ? t('orders.setStatus', { status: t(`status.${target}`) }) : ''}
        onCancel={() => setTarget(null)}
        onOk={() => statusForm.submit()}
        confirmLoading={changing}
        okText={t('buttons.save')}
        cancelText={t('buttons.cancel')}
      >
        <Form form={statusForm} layout="vertical" initialValues={{ notify: true }} onFinish={submitStatus}>
          {target === 'SHIPPED' && (
            <Form.Item name="trackingNo" label={t('fields.trackingNo')} rules={[{ required: true }]} initialValue={o?.trackingNo ?? ''}>
              <Input />
            </Form.Item>
          )}
          <Form.Item name="note" label={t('fields.note')}>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item name="notify" valuePropName="checked">
            <Checkbox>{t('orders.notifyCustomer')}</Checkbox>
          </Form.Item>
        </Form>
      </Modal>
    </Show>
  );
}
