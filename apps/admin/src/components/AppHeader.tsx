'use client';

import { useGetIdentity, useGetLocale, useLogout, useSetLocale, useTranslate } from '@refinedev/core';
import { Button, Grid, Layout, Select, Space, Tag, Typography } from 'antd';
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
  const screens = Grid.useBreakpoint();
  const compact = !screens.md; // phones: no user name, icon-only logout, narrower language picker

  return (
    <Layout.Header
      style={{
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: compact ? 8 : 16,
        paddingInline: compact ? 12 : 24,
        height: 64,
        background: '#fff',
        borderBottom: '1px solid #e6d6c8',
        position: 'sticky',
        top: 0,
        zIndex: 10,
      }}
    >
      <Space size={compact ? 4 : 8}>
        {!compact && <GlobalOutlined aria-hidden />}
        <Select
          aria-label={t('app.language')}
          value={locale}
          style={{ width: compact ? 104 : 130 }}
          options={ADMIN_LOCALES.map((l) => ({ value: l, label: t(`locales.${l}`) }))}
          onChange={(l: string) => {
            setLocale(l);
            void http('/admin/me', { method: 'PATCH', body: { locale: l } }).catch(() => undefined);
          }}
        />
      </Space>
      {user && (
        <Space size={compact ? 4 : 8}>
          {!compact && <Typography.Text strong style={{ whiteSpace: 'nowrap' }}>{user.name}</Typography.Text>}
          <Tag color="#b8723f" style={{ marginInlineEnd: 0 }}>{t(`roles.${user.role}`)}</Tag>
        </Space>
      )}
      <Button icon={<LogoutOutlined />} aria-label={t('app.logout')} title={t('app.logout')} onClick={() => logout()}>
        {!compact && t('app.logout')}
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
