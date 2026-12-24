'use client';

import { Refine, type ResourceProps } from '@refinedev/core';
import { useNotificationProvider } from '@refinedev/antd';
import routerProvider from '@refinedev/nextjs-router';
import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd';
import deDE from 'antd/locale/de_DE';
import enGB from 'antd/locale/en_GB';
import arEG from 'antd/locale/ar_EG';
import {
  AppstoreOutlined,
  BookOutlined,
  CommentOutlined,
  DashboardOutlined,
  EditOutlined,
  FileTextOutlined,
  MailOutlined,
  MessageOutlined,
  PictureOutlined,
  QuestionCircleOutlined,
  RollbackOutlined,
  SettingOutlined,
  ShoppingOutlined,
  SwapOutlined,
  TagsOutlined,
  TeamOutlined,
  HistoryOutlined,
  SafetyOutlined,
  UserOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import '@refinedev/antd/dist/reset.css';
import { accessControlProvider } from './access-control';
import { authProvider } from './auth-provider';
import { dataProvider } from './data-provider';
import { currentLang } from './http';
import { i18n, i18nProvider, type AdminLocale } from './i18n';

const ANTD_LOCALE = { de: deDE, en: enGB, ar: arEG } as const;

/** Mermok design tokens applied to Ant Design. */
const mermokTheme = {
  algorithm: antdTheme.defaultAlgorithm,
  token: {
    colorPrimary: '#2a211c',
    colorLink: '#8a4f2a',
    colorLinkHover: '#b8723f',
    colorInfo: '#b8723f',
    colorSuccess: '#2f6b47',
    colorWarning: '#8c5a0b',
    colorError: '#a63a28',
    colorBgLayout: '#fbf7f2',
    colorBorder: '#e6d6c8',
    colorBorderSecondary: '#ecdfd3',
    colorText: '#2a211c',
    colorTextSecondary: '#76675c',
    borderRadius: 8,
    fontFamily: "Jost, 'IBM Plex Sans Arabic', system-ui, -apple-system, 'Segoe UI', sans-serif",
  },
  components: {
    Layout: { siderBg: '#ffffff', headerBg: '#ffffff', bodyBg: '#fbf7f2' },
    Menu: { itemSelectedBg: '#f6e4d4', itemSelectedColor: '#2a211c' },
    Button: { primaryShadow: 'none' },
  },
};

function useResources(): ResourceProps[] {
  const { t } = useTranslation();
  return useMemo(
    () => [
      { name: 'dashboard', list: '/', meta: { label: t('resources.dashboard'), icon: <DashboardOutlined /> } },
      { name: 'analytics', list: '/analytics', meta: { label: t('resources.analytics'), icon: <BarChartOutlined /> } },
      { name: 'catalog', meta: { label: t('resources.catalog'), icon: <AppstoreOutlined /> } },
      { name: 'products', list: '/products', create: '/products/create', edit: '/products/edit/:id', meta: { parent: 'catalog', label: t('resources.products'), icon: <TagsOutlined /> } },
      { name: 'categories', list: '/categories', create: '/categories/create', edit: '/categories/edit/:id', meta: { parent: 'catalog', label: t('resources.categories'), icon: <AppstoreOutlined /> } },
      { name: 'media', list: '/media', meta: { parent: 'catalog', label: t('resources.media'), icon: <PictureOutlined /> } },
      { name: 'service', meta: { label: t('resources.service'), icon: <ShoppingOutlined /> } },
      { name: 'communications', list: '/communications', show: '/communications/show/:id', meta: { parent: 'service', label: t('resources.communications'), icon: <MessageOutlined /> } },
      { name: 'orders', list: '/orders', show: '/orders/show/:id', meta: { parent: 'service', label: t('resources.orders'), icon: <ShoppingOutlined /> } },
      { name: 'inquiries', list: '/inquiries', show: '/inquiries/show/:id', meta: { parent: 'service', label: t('resources.inquiries'), icon: <CommentOutlined /> } },
      { name: 'withdrawals', list: '/withdrawals', meta: { parent: 'service', label: t('resources.withdrawals'), icon: <RollbackOutlined /> } },
      { name: 'customers', list: '/customers', show: '/customers/show/:id', meta: { parent: 'service', label: t('resources.customers'), icon: <UserOutlined /> } },
      { name: 'newsletter', list: '/newsletter', meta: { parent: 'service', label: t('resources.newsletter'), icon: <MailOutlined /> } },
      { name: 'content', meta: { label: t('resources.content'), icon: <BookOutlined /> } },
      { name: 'pages', list: '/pages', create: '/pages/create', edit: '/pages/edit/:id', meta: { parent: 'content', label: t('resources.pages'), icon: <FileTextOutlined /> } },
      { name: 'texts', list: '/texts', meta: { parent: 'content', label: t('resources.texts'), icon: <EditOutlined /> } },
      { name: 'faq', list: '/faq', create: '/faq/create', edit: '/faq/edit/:id', meta: { parent: 'content', label: t('resources.faq'), icon: <QuestionCircleOutlined /> } },
      { name: 'redirects', list: '/redirects', create: '/redirects/create', edit: '/redirects/edit/:id', meta: { parent: 'content', label: t('resources.redirects'), icon: <SwapOutlined /> } },
      { name: 'system', meta: { label: t('resources.system'), icon: <SettingOutlined /> } },
      { name: 'settings', list: '/settings', meta: { parent: 'system', label: t('resources.settings'), icon: <SettingOutlined /> } },
      { name: 'staff', list: '/staff', create: '/staff/create', edit: '/staff/edit/:id', meta: { parent: 'system', label: t('resources.staff'), icon: <TeamOutlined /> } },
      { name: 'security', list: '/security', meta: { parent: 'system', label: t('resources.security'), icon: <SafetyOutlined /> } },
      { name: 'audit-log', list: '/audit-log', meta: { parent: 'system', label: t('resources.auditLog'), icon: <HistoryOutlined /> } },
    ],
    [t],
  );
}

function RefineApp({ children, locale }: { children: ReactNode; locale: AdminLocale }) {
  const resources = useResources();
  return (
    <ConfigProvider theme={mermokTheme} direction={locale === 'ar' ? 'rtl' : 'ltr'} locale={ANTD_LOCALE[locale]}>
      <AntdApp>
        <Refine
          routerProvider={routerProvider}
          dataProvider={dataProvider}
          authProvider={authProvider}
          accessControlProvider={accessControlProvider}
          i18nProvider={i18nProvider}
          notificationProvider={useNotificationProvider}
          resources={resources}
          options={{
            syncWithLocation: true,
            warnWhenUnsavedChanges: true,
            disableTelemetry: true,
            title: { text: 'Mermok Admin' },
          }}
        >
          {children}
        </Refine>
      </AntdApp>
    </ConfigProvider>
  );
}

export function RefineContext({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<AdminLocale>('de');

  useEffect(() => {
    const stored = currentLang() as AdminLocale;
    void i18n.changeLanguage(stored);
    setLocale(stored);
    const onChange = (lng: string) => setLocale(lng as AdminLocale);
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  return (
    <I18nextProvider i18n={i18n}>
      <RefineApp locale={locale}>{children}</RefineApp>
    </I18nextProvider>
  );
}
