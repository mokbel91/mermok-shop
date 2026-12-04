'use client';

import { useTranslate } from '@refinedev/core';
import { Card, Col, Form, Input, InputNumber, Row, Select, Switch, Tabs, type FormInstance } from 'antd';
import { byLocale, CrudForm, LOCALES, type AdminL } from './CrudForm';
import { ImageManager, type AdminMedia } from './ImageManager';
import { SeoPreview } from './SeoPreview';

const dirOf = (l: AdminL) => (l === 'ar' ? 'rtl' : 'ltr');

// ───────────────────────── Categories ─────────────────────────

interface CategoryRecord {
  id: string;
  key: string;
  sort: number;
  image: AdminMedia | null;
  translations: Array<{ locale: AdminL; name: string; slug: string; description?: string | null; seoTitle?: string | null; seoDescription?: string | null }>;
}
interface CategoryValues {
  key: string;
  sort: number;
  images: AdminMedia[];
  tr: Record<string, { name?: string; slug?: string; description?: string; seoTitle?: string; seoDescription?: string }>;
}

export function CategoryForm({ id }: { id?: string }) {
  const t = useTranslate();
  return (
    <CrudForm<CategoryRecord, CategoryValues>
      resource="categories"
      id={id}
      initialValues={{ sort: 0, images: [] }}
      toForm={(r) => ({ key: r.key, sort: r.sort, images: r.image ? [r.image] : [], tr: byLocale(r.translations) as CategoryValues['tr'] })}
      fromForm={(v) => ({
        key: v.key,
        sort: v.sort ?? 0,
        imageId: v.images?.[0]?.id ?? null,
        translations: LOCALES.filter((l) => v.tr?.[l]?.name).map((l) => ({ locale: l, ...clean(v.tr[l]) })),
      })}
    >
      {() => (
        <Row gutter={24}>
          <Col xs={24} lg={16}>
            <Tabs
              items={LOCALES.map((l) => ({
                key: l,
                forceRender: true,
                label: t(`locales.${l}`),
                children: (
                  <div dir={dirOf(l)}>
                    <Form.Item name={['tr', l, 'name']} label={t('fields.name')} rules={l === 'de' ? [{ required: true }] : []}>
                      <Input />
                    </Form.Item>
                    <Form.Item name={['tr', l, 'slug']} label={t('fields.slug')}>
                      <Input dir="ltr" placeholder="auto" />
                    </Form.Item>
                    <Form.Item name={['tr', l, 'description']} label={t('fields.description')}>
                      <Input.TextArea rows={3} />
                    </Form.Item>
                    <Form.Item name={['tr', l, 'seoTitle']} label={t('fields.seoTitle')}>
                      <Input />
                    </Form.Item>
                    <Form.Item name={['tr', l, 'seoDescription']} label={t('fields.seoDescription')}>
                      <Input.TextArea rows={2} />
                    </Form.Item>
                  </div>
                ),
              }))}
            />
          </Col>
          <Col xs={24} lg={8}>
            <Form.Item name="key" label={t('fields.key')} rules={[{ required: true, min: 2 }]}>
              <Input />
            </Form.Item>
            <Form.Item name="sort" label={t('fields.sort')}>
              <InputNumber style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="images" label={t('fields.image')}>
              <ImageManagerField single />
            </Form.Item>
          </Col>
        </Row>
      )}
    </CrudForm>
  );
}

function ImageManagerField({ value, onChange, single }: { value?: AdminMedia[]; onChange?: (v: AdminMedia[]) => void; single?: boolean }) {
  return <ImageManager value={value ?? []} onChange={(v) => onChange?.(single ? v.slice(-1) : v)} />;
}

function clean<T extends object>(o: T | undefined): Partial<T> {
  return Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v !== null && v !== undefined)) as Partial<T>;
}

// ───────────────────────── Pages ─────────────────────────

const HOME_BLOCKS = ['announcement', 'heroEyebrow', 'heroTitle', 'heroTagline', 'heroText'] as const;

interface PageRecord {
  id: string;
  key: string;
  translations: Array<{ locale: AdminL; title: string; slug: string; body: string; blocks?: Record<string, string> | null; seoTitle?: string | null; seoDescription?: string | null }>;
}
interface PageValues {
  key: string;
  tr: Record<string, { title?: string; slug?: string; body?: string; blocks?: Record<string, string>; seoTitle?: string; seoDescription?: string }>;
}

export function PageForm({ id }: { id?: string }) {
  const t = useTranslate();
  return (
    <CrudForm<PageRecord, PageValues>
      resource="pages"
      id={id}
      toForm={(r) => ({ key: r.key, tr: byLocale(r.translations) as PageValues['tr'] })}
      fromForm={(v) => ({
        key: v.key,
        translations: LOCALES.filter((l) => v.tr?.[l]?.title).map((l) => {
          const row = clean(v.tr[l]);
          return { locale: l, ...row, blocks: row.blocks ? clean(row.blocks) : undefined };
        }),
      })}
    >
      {(form) => <PageFields form={form as FormInstance} />}
    </CrudForm>
  );
}

function PageFields({ form }: { form: FormInstance }) {
  const t = useTranslate();
  const key = Form.useWatch('key', form) as string | undefined;
  return (
    <>
      <Form.Item name="key" label={t('fields.key')} rules={[{ required: true, min: 2 }]} style={{ maxWidth: 320 }}>
        <Input />
      </Form.Item>
      <Tabs
        items={LOCALES.map((l) => ({
          key: l,
          forceRender: true,
          label: t(`locales.${l}`),
          children: <PageLocale l={l} isHome={key === 'home'} />,
        }))}
      />
    </>
  );
}

function PageLocale({ l, isHome }: { l: AdminL; isHome: boolean }) {
  const t = useTranslate();
  const form = Form.useFormInstance();
  const v = Form.useWatch(['tr', l], form) as PageValues['tr'][string] | undefined;
  return (
    <div dir={dirOf(l)}>
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Form.Item name={['tr', l, 'title']} label={t('fields.title')} rules={l === 'de' ? [{ required: true }] : []}>
            <Input />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name={['tr', l, 'slug']} label={t('fields.slug')}>
            <Input dir="ltr" placeholder="auto" />
          </Form.Item>
        </Col>
      </Row>
      {isHome && (
        <Card size="small" style={{ marginBottom: 16 }}>
          {HOME_BLOCKS.map((b) => (
            <Form.Item key={b} name={['tr', l, 'blocks', b]} label={t(`fields.${b}`)}>
              {b === 'heroText' ? <Input.TextArea rows={3} /> : <Input />}
            </Form.Item>
          ))}
        </Card>
      )}
      <Form.Item name={['tr', l, 'body']} label={t('fields.body')}>
        <Input.TextArea rows={16} style={{ fontFamily: 'ui-monospace, monospace' }} />
      </Form.Item>
      <Form.Item name={['tr', l, 'seoTitle']} label={t('fields.seoTitle')}>
        <Input />
      </Form.Item>
      <Form.Item name={['tr', l, 'seoDescription']} label={t('fields.seoDescription')}>
        <Input.TextArea rows={2} />
      </Form.Item>
      <SeoPreview title={v?.seoTitle || v?.title || ''} description={v?.seoDescription || (v?.body ?? '').replace(/[#>*|_-]/g, ' ')} path={`/${l}/${v?.slug || '…'}`} />
    </div>
  );
}

// ───────────────────────── FAQ ─────────────────────────

interface FaqRecord {
  id: string;
  category: string;
  sort: number;
  translations: Record<string, { question: string; answer: string }>;
}

export function FaqForm({ id }: { id?: string }) {
  const t = useTranslate();
  return (
    <CrudForm<FaqRecord, Omit<FaqRecord, 'id'>>
      resource="faq"
      id={id}
      initialValues={{ category: 'shipping', sort: 0 }}
      toForm={(r) => ({ category: r.category, sort: r.sort, translations: r.translations })}
      fromForm={(v) => ({ category: v.category, sort: v.sort ?? 0, translations: v.translations ?? {} })}
    >
      {() => (
        <>
          <Row gutter={16}>
            <Col xs={24} md={8}>
              <Form.Item name="category" label={t('fields.category')} rules={[{ required: true }]}>
                <Select options={['shipping', 'returns', 'care', 'custom'].map((c) => ({ value: c, label: t(`faqCategory.${c}`) }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={4}>
              <Form.Item name="sort" label={t('fields.sort')}>
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Tabs
            items={LOCALES.map((l) => ({
              key: l,
              forceRender: true,
              label: t(`locales.${l}`),
              children: (
                <div dir={dirOf(l)}>
                  <Form.Item name={['translations', l, 'question']} label={t('fields.question')} rules={l === 'de' ? [{ required: true }] : []}>
                    <Input />
                  </Form.Item>
                  <Form.Item name={['translations', l, 'answer']} label={t('fields.answer')} rules={l === 'de' ? [{ required: true }] : []}>
                    <Input.TextArea rows={5} />
                  </Form.Item>
                </div>
              ),
            }))}
          />
        </>
      )}
    </CrudForm>
  );
}

// ───────────────────────── Redirects ─────────────────────────

interface RedirectRecord {
  id: string;
  fromPath: string;
  toPath: string;
  statusCode: number;
}

export function RedirectForm({ id }: { id?: string }) {
  const t = useTranslate();
  return (
    <CrudForm<RedirectRecord, Omit<RedirectRecord, 'id'>>
      resource="redirects"
      id={id}
      initialValues={{ statusCode: 301 }}
      toForm={(r) => ({ fromPath: r.fromPath, toPath: r.toPath, statusCode: r.statusCode })}
      fromForm={(v) => v}
    >
      {() => (
        <Row gutter={16}>
          <Col xs={24} md={10}>
            <Form.Item name="fromPath" label={t('fields.fromPath')} rules={[{ required: true, pattern: /^\//, message: '/…' }]}>
              <Input placeholder="/de/alter-pfad" />
            </Form.Item>
          </Col>
          <Col xs={24} md={10}>
            <Form.Item name="toPath" label={t('fields.toPath')} rules={[{ required: true }]}>
              <Input placeholder="/de/shop" />
            </Form.Item>
          </Col>
          <Col xs={24} md={4}>
            <Form.Item name="statusCode" label={t('fields.statusCode')}>
              <Select options={[301, 302, 308].map((c) => ({ value: c, label: String(c) }))} />
            </Form.Item>
          </Col>
        </Row>
      )}
    </CrudForm>
  );
}

// ───────────────────────── Staff users ─────────────────────────

interface StaffRecord {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'EDITOR' | 'ORDER_DESK';
  locale: AdminL;
  active: boolean;
}

export function StaffForm({ id }: { id?: string }) {
  const t = useTranslate();
  return (
    <CrudForm<StaffRecord, Omit<StaffRecord, 'id'> & { password?: string }>
      resource="staff"
      id={id}
      initialValues={{ role: 'EDITOR', locale: 'de', active: true }}
      toForm={(r) => ({ email: r.email, name: r.name, role: r.role, locale: r.locale, active: r.active })}
      fromForm={(v) => ({ ...v, password: v.password || undefined })}
    >
      {() => (
        <Row gutter={16} style={{ maxWidth: 720 }}>
          <Col xs={24} md={12}>
            <Form.Item name="name" label={t('fields.name')} rules={[{ required: true }]}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="email" label={t('fields.email')} rules={[{ required: true, type: 'email' }]}>
              <Input type="email" />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="role" label={t('fields.role')}>
              <Select options={['ADMIN', 'EDITOR', 'ORDER_DESK'].map((r) => ({ value: r, label: t(`roles.${r}`) }))} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="locale" label={t('fields.locale')}>
              <Select options={LOCALES.map((l) => ({ value: l, label: t(`locales.${l}`) }))} />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item
              name="password"
              label={t('fields.password')}
              extra={t('fields.passwordHint')}
              rules={[{ required: !id, min: 10 }]}
            >
              <Input.Password autoComplete="new-password" />
            </Form.Item>
          </Col>
          <Col xs={24} md={12}>
            <Form.Item name="active" label={t('fields.active')} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Col>
        </Row>
      )}
    </CrudForm>
  );
}
