'use client';

import { Create, Edit } from '@refinedev/antd';
import { useCreate, useNavigation, useOne, useUpdate } from '@refinedev/core';
import { Form, type FormInstance } from 'antd';
import { useEffect, type ReactNode } from 'react';
import type { ApiHttpError } from '@/providers/http';

/**
 * Create/Edit wrapper for records whose API shape differs from the form shape
 * (translation arrays ↔ per-locale tabs). `toForm` maps the record, `fromForm` the payload.
 */
export function CrudForm<R extends { id: string }, V extends object>({
  resource,
  id,
  toForm,
  fromForm,
  initialValues,
  children,
}: {
  resource: string;
  id?: string;
  toForm: (r: R) => V;
  fromForm: (v: V) => object;
  initialValues?: Partial<V>;
  children: (form: FormInstance<V>, record?: R) => ReactNode;
}) {
  const [form] = Form.useForm<V>();
  const { list, edit } = useNavigation();
  const { data, isLoading } = useOne<R>({ resource, id, queryOptions: { enabled: !!id } });
  const { mutate: update, isLoading: updating } = useUpdate<R, ApiHttpError>();
  const { mutate: create, isLoading: creating } = useCreate<R, ApiHttpError>();
  const record = data?.data;

  useEffect(() => {
    if (record) form.setFieldsValue(toForm(record) as Parameters<typeof form.setFieldsValue>[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record, form]);

  const submit = (values: V) => {
    const payload = fromForm(values);
    if (id) update({ resource, id, values: payload });
    else create({ resource, values: payload }, { onSuccess: (res) => (res.data?.id ? edit(resource, res.data.id) : list(resource)) });
  };

  const Wrapper = id ? Edit : Create;
  return (
    <Wrapper isLoading={!!id && isLoading} saveButtonProps={{ onClick: () => form.submit(), loading: updating || creating }}>
      <Form form={form} layout="vertical" onFinish={submit} initialValues={initialValues as object}>
        {children(form, record)}
      </Form>
    </Wrapper>
  );
}

export const LOCALES = ['de', 'en', 'ar'] as const;
export type AdminL = (typeof LOCALES)[number];

/** translations array → { de: {...}, en: {...} } */
export function byLocale<T extends { locale: string }>(rows: T[] | undefined): Record<string, T> {
  return Object.fromEntries((rows ?? []).map((r) => [r.locale, r]));
}
