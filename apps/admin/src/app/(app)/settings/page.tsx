'use client';

import { useCustom, useCustomMutation, useTranslate } from '@refinedev/core';
import { App, Button, Card, Col, Form, Input, InputNumber, Row, Skeleton } from 'antd';
import { useEffect } from 'react';
import { toCents, toEur } from '@/lib/format';

interface Settings {
  freeShippingThresholdCents: number;
  shippingStandardCents: number;
  shippingExpressCents: number;
  giftWrapCents: number;
  vatRate: number;
  contactEmail: string;
  contactPhone: string;
  workshopAddress: string;
  legalEntity: string;
  bankDetails: string;
  announcement: string;
}

const MONEY = ['freeShippingThresholdCents', 'shippingStandardCents', 'shippingExpressCents', 'giftWrapCents'] as const;
const LABEL: Record<(typeof MONEY)[number], string> = {
  freeShippingThresholdCents: 'settings.freeShippingThreshold',
  shippingStandardCents: 'settings.shippingStandard',
  shippingExpressCents: 'settings.shippingExpress',
  giftWrapCents: 'settings.giftWrap',
};

/** Shop settings (admin only): shipping, VAT, contact, legal entity, bank details. */
export default function SettingsPage() {
  const t = useTranslate();
  const { message } = App.useApp();
  const [form] = Form.useForm<Settings>();
  const { data, isLoading } = useCustom<Settings>({ url: '/api/v1/admin/settings', method: 'get' });
  const { mutate, isLoading: saving } = useCustomMutation();

  useEffect(() => {
    const s = data?.data;
    if (!s) return;
    form.setFieldsValue({ ...s, ...Object.fromEntries(MONEY.map((k) => [k, toEur(s[k])])) });
  }, [data, form]);

  if (isLoading) return <Skeleton active />;

  const onFinish = (v: Settings) =>
    mutate(
      {
        url: '/api/v1/admin/settings',
        method: 'put',
        values: { ...v, ...Object.fromEntries(MONEY.map((k) => [k, toCents(v[k]) ?? 0])) },
      },
      { onSuccess: () => message.success(t('settings.saved')) },
    );

  return (
    <Card title={t('settings.title')}>
      <Form form={form} layout="vertical" style={{ maxWidth: 900 }} onFinish={onFinish}>
        <Row gutter={16}>
          {MONEY.map((k) => (
            <Col xs={12} md={6} key={k}>
              <Form.Item name={k} label={t(LABEL[k])} rules={[{ required: true }]}>
                <InputNumber min={0} precision={2} addonAfter="€" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          ))}
          <Col xs={12} md={6}>
            <Form.Item name="vatRate" label={t('settings.vatRate')} rules={[{ required: true }]}>
              <InputNumber min={0} max={1} step={0.01} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} md={9}>
            <Form.Item name="contactEmail" label={t('settings.contactEmail')} rules={[{ type: 'email' }]}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} md={9}>
            <Form.Item name="contactPhone" label={t('settings.contactPhone')}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="workshopAddress" label={t('settings.workshopAddress')}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="legalEntity" label={t('settings.legalEntity')}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="announcement" label={t('settings.announcement')}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="bankDetails" label={t('settings.bankDetails')}>
              <Input.TextArea rows={4} />
            </Form.Item>
          </Col>
        </Row>
        <Button type="primary" htmlType="submit" loading={saving}>
          {t('buttons.save')}
        </Button>
      </Form>
    </Card>
  );
}
