'use client';

import { useGetIdentity, useTranslate } from '@refinedev/core';
import { Alert, App, Button, Card, Input, Space, Steps, Tag, Typography } from 'antd';
import { useState } from 'react';
import { http, type ApiHttpError } from '@/providers/http';
import type { StaffIdentity } from '@/providers/auth-provider';

/** Own account: switch the two-factor sign-in (authenticator app) on or off. */
export default function SecurityPage() {
  const t = useTranslate();
  const { message } = App.useApp();
  const { data: me } = useGetIdentity<StaffIdentity>();
  const [setup, setSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError((e as ApiHttpError).message);
    } finally {
      setBusy(false);
    }
  };

  const start = () =>
    run(async () => {
      const { data } = await http<{ secret: string; otpauthUrl: string }>('/auth/staff/2fa/setup', { method: 'POST' });
      setSetup(data);
    });
  const enable = () =>
    run(async () => {
      await http('/auth/staff/2fa/enable', { body: { code } });
      setSetup(null);
      setCode('');
      message.success(t('security.enabled'));
      // full reload: the whole admin is unlocked once 2FA is on (and the cached identity is refreshed)
      window.location.href = '/';
    });
  const disable = () =>
    run(async () => {
      await http('/auth/staff/2fa/disable', { body: { code } });
      window.location.href = '/login';
    });

  const on = !!me?.twoFactor;
  const grouped = setup?.secret.replace(/(.{4})/g, '$1 ').trim();

  return (
    <Card title={t('security.title')} extra={<Tag color={on ? 'green' : 'default'}>{on ? t('security.on') : t('security.off')}</Tag>} style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary">{t('security.intro')}</Typography.Paragraph>
      {me?.twoFactorRequired && !on && <Alert type="warning" showIcon message={t('security.required')} style={{ marginBottom: 16 }} />}
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

      {!on && !setup && (
        <Button type="primary" onClick={start} loading={busy}>
          {t('security.start')}
        </Button>
      )}

      {!on && setup && (
        <Steps
          direction="vertical"
          current={1}
          items={[
            {
              title: t('security.step1'),
              description: (
                <Space direction="vertical">
                  <Typography.Text>{t('security.step1Text')}</Typography.Text>
                  <Typography.Text code copyable={{ text: setup.secret }} style={{ fontSize: 16, letterSpacing: 1 }}>
                    {grouped}
                  </Typography.Text>
                  <a href={setup.otpauthUrl}>{t('security.openApp')}</a>
                </Space>
              ),
            },
            {
              title: t('security.step2'),
              description: (
                <Space>
                  <Input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} style={{ width: 140 }} placeholder="123 456" />
                  <Button type="primary" onClick={enable} loading={busy} disabled={code.replace(/\s/g, '').length !== 6}>
                    {t('security.confirm')}
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      )}

      {on && me?.twoFactorRequired && <Typography.Text type="secondary">{t('security.requiredOn')}</Typography.Text>}

      {on && !me?.twoFactorRequired && (
        <Space direction="vertical">
          <Typography.Text>{t('security.disableText')}</Typography.Text>
          <Space>
            <Input value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={7} style={{ width: 140 }} placeholder="123 456" />
            <Button danger onClick={disable} loading={busy} disabled={code.replace(/\s/g, '').length !== 6}>
              {t('security.disable')}
            </Button>
          </Space>
        </Space>
      )}
    </Card>
  );
}
