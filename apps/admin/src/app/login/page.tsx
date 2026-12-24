'use client';

import { useLogin, useTranslate } from '@refinedev/core';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import Link from 'next/link';
import { useState } from 'react';
import { AppTitle } from '@/components/AppHeader';

interface Values {
  email: string;
  password: string;
  code?: string;
}

/** Staff sign-in; asks for the authenticator code when the account has 2FA switched on. */
export default function LoginPage() {
  const t = useTranslate();
  const { mutate: login, isLoading } = useLogin<Values>();
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form] = Form.useForm<Values>();

  const submit = (v: Values) => {
    setError(null);
    login(v, {
      onSuccess: (r) => {
        if (r.success) return;
        if (r.error?.name === 'totpRequired') {
          setNeedCode(true);
          setTimeout(() => form.getFieldInstance('code')?.focus?.(), 50);
          return;
        }
        setError(r.error?.message ?? t('security.loginFailed'));
      },
    });
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#fbf7f2' }}>
      <Card style={{ width: 400, maxWidth: '100%' }}>
        <div style={{ marginBottom: 24 }}>
          <AppTitle collapsed={false} />
        </div>
        <Typography.Title level={3} style={{ marginTop: 0 }}>
          {t('pages.login.title', 'Anmelden')}
        </Typography.Title>
        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
        <Form form={form} layout="vertical" requiredMark={false} onFinish={submit} initialValues={{ email: '', password: '' }}>
          <Form.Item name="email" label={t('pages.login.fields.email', 'E-Mail')} rules={[{ required: true, type: 'email' }]}>
            <Input autoComplete="username" disabled={needCode} />
          </Form.Item>
          <Form.Item name="password" label={t('pages.login.fields.password', 'Passwort')} rules={[{ required: true }]}>
            <Input.Password autoComplete="current-password" disabled={needCode} />
          </Form.Item>
          {needCode && (
            <Form.Item name="code" label={t('security.codeLabel')} extra={t('security.codeHint')} rules={[{ required: true, pattern: /^\s*\d{3}\s?\d{3}\s*$/ }]}>
              <Input inputMode="numeric" autoComplete="one-time-code" maxLength={7} />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" block loading={isLoading}>
            {t('pages.login.signin', 'Anmelden')}
          </Button>
          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <Link href="/forgot-password">{t('pages.login.buttons.forgotPassword', 'Passwort vergessen?')}</Link>
          </div>
        </Form>
      </Card>
    </div>
  );
}
