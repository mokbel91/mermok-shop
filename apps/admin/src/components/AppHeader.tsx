'use client';

import { useGetIdentity, useGetLocale, useLogout, useSetLocale, useTranslate } from '@refinedev/core';
import { Layout, Select, Space, Tag, Typography, Button } from 'antd';
import { GlobalOutlined, LogoutOutlined } from '@ant-design/icons';
import type { StaffIdentity } from '@/providers/auth-provider';
import { http } from '@/providers/http';
import { ADMIN_LOCALES } from '@/providers/i18n';

/** Header with the staff member's UI language (persisted per user via PATCH /admin/me). */
export function AppHeader() {
  const t = useTranslate();
  const locale = useGetLocale()();
  const setLocale = useSetLocale();
  const { data: user } = useGetIdentity<StaffIdentity>();
  const { mutate: logout } = useLogout();

  return (
    <Layout.Header
      style={{
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 16,
        paddingInline: 24,
        height: 64,
        background: '#fff',
        borderBottom: '1px solid #e6d6c8',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}
    >
      <Space>
        <GlobalOutlined aria-hidden />
        <Select
          aria-label={t('app.language')}
          value={locale}
          style={{ width: 130 }}
          options={ADMIN_LOCALES.map((l) => ({ value: l, label: t(`locales.${l}`) }))}
          onChange={(l: string) => {
            setLocale(l);
            void http('/admin/me', { method: 'PATCH', body: { locale: l } }).catch(() => undefined);
          }}
        />
      </Space>
      {user && (
        <Space>
          <Typography.Text strong>{user.name}</Typography.Text>
          <Tag color="#b8723f">{t(`roles.${user.role}`)}</Tag>
        </Space>
      )}
      <Button icon={<LogoutOutlined />} onClick={() => logout()}>
        {t('app.logout')}
      </Button>
    </Layout.Header>
  );
}

export function AppTitle({ collapsed }: { collapsed: boolean }) {
  return (
    <a href="/" className="mk-title" style={{ fontSize: 20 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/mark.svg" alt="" width={28} height={24} />
      {!collapsed && <span>MERMOK</span>}
    </a>
  );
}
