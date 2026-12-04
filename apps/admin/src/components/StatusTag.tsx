'use client';

import { useTranslate } from '@refinedev/core';
import { Tag } from 'antd';
import { STATUS_COLOR } from '@/lib/format';

export function StatusTag({ status }: { status: string }) {
  const t = useTranslate();
  return <Tag color={STATUS_COLOR[status] ?? 'default'}>{t(`status.${status}`, status)}</Tag>;
}
