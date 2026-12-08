'use client';

import { useTranslate } from '@refinedev/core';
import { FileTextOutlined, SaveOutlined } from '@ant-design/icons';
import {
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Row,
  Select,
  Space,
  Switch,
  Typography,
} from 'antd';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { StatusTag } from '@/components/StatusTag';
import { dateTime, euro, toCents, toEur } from '@/lib/format';
import { REFUND_METHODS, RETURN_METHODS, withdrawalReply } from '@/lib/withdrawal-text';
import { http } from '@/providers/http';

export interface WithdrawalThread {
  id: string;
  orderNumber: string;
  name: string;
  email: string;
  locale: string;
  items: string | null;
  reason: string | null;
  receivedAt: string;
  receiptSentAt: string | null;
  processedAt: string | null;
  returnMethod: string | null;
  refundMethod: string | null;
  refundCents: number | null;
  adminNote: string | null;
  order: {
    id: string;
    number: string;
    status: string;
    totalCents: number;
    allowedTransitions: string[];
  } | null;
}

/**
 * Handling of one withdrawal (cancellation / return): details, chosen return + refund option,
 * optional order cancellation and a reply template in the customer's language.
 */
export function WithdrawalPanel({
  w,
  onChanged,
  onTemplate,
}: {
  w: WithdrawalThread;
  onChanged: () => void;
  onTemplate: (text: string) => void;
}) {
  const t = useTranslate();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const shipped = !!w.order && ['SHIPPED', 'COMPLETED'].includes(w.order.status);
  const paid = !!w.order && ['PAID', 'SHIPPED', 'COMPLETED'].includes(w.order.status);

  useEffect(() => {
    form.setFieldsValue({
      returnMethod: w.returnMethod ?? (w.order && !shipped ? 'NONE' : 'SELF'),
      refundMethod: w.refundMethod ?? (paid ? 'ORIGINAL' : 'NONE'),
      refundEur: toEur(w.refundCents ?? w.order?.totalCents ?? null),
      adminNote: w.adminNote ?? '',
      processed: !!w.processedAt,
    });
  }, [w, form, shipped, paid]);

  const values = () => {
    const v = form.getFieldsValue();
    return {
      returnMethod: v.returnMethod ?? null,
      refundMethod: v.refundMethod ?? null,
      refundCents: toCents(v.refundEur) ?? null,
      adminNote: v.adminNote ?? null,
      processed: !!v.processed,
    };
  };

  const save = async () => {
    setSaving(true);
    try {
      await http(`/admin/withdrawals/${w.id}`, { method: 'PATCH', body: values() });
      message.success(t('notifications.success'));
      onChanged();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const cancelOrder = async () => {
    if (!w.order) return;
    try {
      await http(`/admin/orders/${w.order.id}/status`, {
        method: 'PATCH',
        body: { status: 'CANCELLED', notify: true, note: `Widerruf ${w.orderNumber}` },
      });
      message.success(t('notifications.success'));
      onChanged();
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  const template = () => {
    const v = values();
    onTemplate(
      withdrawalReply({
        locale: w.locale,
        orderNumber: w.orderNumber,
        returnMethod: v.returnMethod,
        refundMethod: v.refundMethod,
        refundCents: v.refundCents,
        note: '',
      }),
    );
  };

  return (
    <Card
      size="small"
      style={{ marginBottom: 16 }}
      title={`${t('resources.withdrawals')} · ${w.orderNumber}`}
      extra={w.processedAt ? <StatusTag status="CLOSED" /> : <StatusTag status="OPEN" />}
    >
      <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered style={{ marginBottom: 16 }}>
        <Descriptions.Item label={t('fields.orderNumber')}>
          {w.order ? (
            <Space>
              <Link href={`/orders/show/${w.order.id}`}>{w.order.number}</Link>
              <StatusTag status={w.order.status} />
              {euro(w.order.totalCents)}
            </Space>
          ) : (
            <Typography.Text type="warning">
              {w.orderNumber} · {t('wd.noOrder')}
            </Typography.Text>
          )}
        </Descriptions.Item>
        <Descriptions.Item label={t('fields.receivedAt')}>
          {dateTime(w.receivedAt)}
        </Descriptions.Item>
        <Descriptions.Item label={t('wd.items')}>{w.items || '–'}</Descriptions.Item>
        <Descriptions.Item label={t('wd.reason')}>{w.reason || '–'}</Descriptions.Item>
        <Descriptions.Item label={t('fields.locale')}>{w.locale.toUpperCase()}</Descriptions.Item>
        <Descriptions.Item label={t('wd.receipt')}>
          {w.receiptSentAt ? dateTime(w.receiptSentAt) : '–'}
        </Descriptions.Item>
      </Descriptions>

      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col xs={24} md={8}>
            <Form.Item name="returnMethod" label={t('wd.returnMethod')}>
              <Select
                options={RETURN_METHODS.map((m) => ({ value: m, label: t(`wd.return.${m}`) }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item name="refundMethod" label={t('wd.refundMethod')}>
              <Select
                options={REFUND_METHODS.map((m) => ({ value: m, label: t(`wd.refund.${m}`) }))}
              />
            </Form.Item>
          </Col>
          <Col xs={24} md={8}>
            <Form.Item name="refundEur" label={t('wd.refundAmount')}>
              <InputNumber min={0} step={0.01} addonAfter="€" style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="adminNote" label={t('wd.note')}>
          <Input.TextArea rows={2} placeholder={t('wd.notePlaceholder')} />
        </Form.Item>
        <Space wrap>
          <Form.Item name="processed" valuePropName="checked" noStyle>
            <Switch
              checkedChildren={t('common.markProcessed')}
              unCheckedChildren={t('status.OPEN')}
            />
          </Form.Item>
          <Button icon={<SaveOutlined />} loading={saving} onClick={() => void save()}>
            {t('buttons.save')}
          </Button>
          <Button type="primary" icon={<FileTextOutlined />} onClick={template}>
            {t('wd.useTemplate')}
          </Button>
          {w.order?.allowedTransitions.includes('CANCELLED') && (
            <Popconfirm
              title={t('comms.confirmStatus', {
                number: w.order.number,
                status: t('status.CANCELLED'),
              })}
              onConfirm={() => void cancelOrder()}
            >
              <Button danger>{t('wd.cancelOrder')}</Button>
            </Popconfirm>
          )}
        </Space>
      </Form>
    </Card>
  );
}
