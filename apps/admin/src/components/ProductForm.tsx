'use client';

import { Create, Edit, useSelect } from '@refinedev/antd';
import { useCreate, useCustomMutation, useNavigation, useOne, useTranslate, useUpdate } from '@refinedev/core';
import { Alert, App, Button, Card, Checkbox, Col, Form, Input, InputNumber, Row, Select, Space, Switch, Tabs, Tag, Upload } from 'antd';
import { DeleteOutlined, PlusOutlined, TranslationOutlined, UploadOutlined } from '@ant-design/icons';
import { useEffect, useState } from 'react';
import { toCents, toEur } from '@/lib/format';
import type { ApiHttpError } from '@/providers/http';
import { http } from '@/providers/http';
import { ImageManager, type AdminMedia } from './ImageManager';
import { SeoPreview } from './SeoPreview';

const LOCALES = ['de', 'en', 'ar'] as const;
type L = (typeof LOCALES)[number];

const TR_FIELDS = ['name', 'slug', 'subtitle', 'description', 'material', 'manufacturing', 'finishLabel', 'care', 'safetyInfo', 'seoTitle', 'seoDescription', 'isDraft'] as const;

interface ProductRecord {
  id: string;
  sku: string;
  priceCents: number;
  compareAtCents: number | null;
  stock: number;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  badge: string | null;
  featured: boolean;
  isUnique: boolean;
  sort: number;
  foodSafe: boolean;
  finish: string | null;
  weightG: number | null;
  heightCm: number | null;
  widthCm: number | null;
  depthCm: number | null;
  videoUrl: string | null;
  showProcess: boolean;
  categoryId: string | null;
  translations: Array<Record<string, unknown> & { locale: L }>;
  variants: Array<{ id: string; sku: string; option: string; priceDeltaCents: number; stock: number; labels: Record<string, string> }>;
  images: AdminMedia[];
  missingLocales: L[];
}

function toForm(r: ProductRecord) {
  return {
    sku: r.sku,
    priceEur: toEur(r.priceCents),
    compareAtEur: toEur(r.compareAtCents),
    stock: r.stock,
    status: r.status,
    badge: r.badge ?? 'none',
    featured: r.featured,
    isUnique: !!r.isUnique,
    sort: r.sort,
    foodSafe: r.foodSafe,
    finish: r.finish ?? undefined,
    weightG: r.weightG,
    heightCm: r.heightCm,
    widthCm: r.widthCm,
    depthCm: r.depthCm,
    videoUrl: r.videoUrl,
    showProcess: r.showProcess !== false,
    categoryId: r.categoryId ?? undefined,
    tr: Object.fromEntries(r.translations.map((t) => [t.locale, Object.fromEntries(TR_FIELDS.map((f) => [f, t[f] ?? undefined]))])),
    variants: r.variants.map((v) => ({ id: v.id, sku: v.sku, option: v.option, priceDeltaEur: toEur(v.priceDeltaCents), stock: v.stock, labels: v.labels })),
  };
}

type FormValues = ReturnType<typeof toForm>;

function fromForm(v: FormValues, images: AdminMedia[]) {
  const tr = (v.tr ?? {}) as Record<string, Record<string, unknown>>;
  return {
    sku: v.sku,
    priceCents: toCents(v.priceEur) ?? 0,
    compareAtCents: toCents(v.compareAtEur),
    stock: v.stock ?? 0,
    status: v.status,
    badge: v.badge === 'none' ? null : v.badge,
    featured: !!v.featured,
    isUnique: !!v.isUnique,
    sort: v.sort ?? 0,
    foodSafe: !!v.foodSafe,
    finish: v.finish ?? null,
    weightG: v.weightG ?? null,
    heightCm: v.heightCm ?? null,
    widthCm: v.widthCm ?? null,
    depthCm: v.depthCm ?? null,
    videoUrl: v.videoUrl || null,
    showProcess: v.showProcess !== false,
    categoryId: v.categoryId ?? null,
    translations: LOCALES.filter((l) => tr[l]?.name).map((l) => {
      const out: Record<string, unknown> = { locale: l };
      for (const f of TR_FIELDS) {
        const val = tr[l][f];
        if (val !== undefined && val !== null) out[f] = val;
      }
      out.isDraft = !!tr[l].isDraft;
      return out;
    }),
    variants: (v.variants ?? []).map((x) => ({
      id: x.id,
      sku: x.sku,
      option: x.option,
      priceDeltaCents: toCents(x.priceDeltaEur) ?? 0,
      stock: x.stock ?? 0,
      labels: x.labels ?? {},
    })),
    imageIds: images.map((i) => i.id),
  };
}

/** Product create/edit (FR-44): DE/EN/AR tabs, variants, images, SEO preview, publish check. */
export function ProductForm({ id }: { id?: string }) {
  const t = useTranslate();
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const [images, setImages] = useState<AdminMedia[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const { edit } = useNavigation();
  const { data, isLoading, refetch } = useOne<ProductRecord>({ resource: 'products', id, queryOptions: { enabled: !!id } });
  const { mutate: update, isLoading: updating } = useUpdate<ProductRecord, ApiHttpError>();
  const { mutate: create, isLoading: creating } = useCreate<ProductRecord, ApiHttpError>();
  const { mutate: custom, isLoading: translating } = useCustomMutation<ProductRecord>();
  const { selectProps: categorySelect } = useSelect({ resource: 'categories', optionLabel: 'name', optionValue: 'id', pagination: { mode: 'off' } });
  const record = data?.data;

  useEffect(() => {
    if (!record) return;
    form.setFieldsValue(toForm(record));
    setImages(record.images);
    setMissing(record.missingLocales);
  }, [record, form]);

  const onError = (e: ApiHttpError) => {
    const ml = e.body?.missingLocales as string[] | undefined;
    if (ml) setMissing(ml);
  };

  const submit = (values: FormValues) => {
    const payload = fromForm(values, images);
    if (id) {
      update({ resource: 'products', id, values: payload }, { onError, onSuccess: () => setMissing([]) });
    } else {
      create({ resource: 'products', values: payload }, { onError, onSuccess: (res) => edit('products', res.data.id) });
    }
  };

  const copyFromGerman = () => {
    const de = (form.getFieldValue(['tr', 'de']) ?? {}) as Record<string, unknown>;
    if (!de.name) {
      message.warning(t('products.needGerman'));
      return;
    }
    for (const l of LOCALES) {
      if (l === 'de') continue;
      for (const f of TR_FIELDS) {
        if (f === 'slug' || f === 'isDraft' || f.startsWith('seo')) continue;
        const cur = form.getFieldValue(['tr', l, f]);
        if ((cur === undefined || cur === null || cur === '') && de[f]) form.setFieldValue(['tr', l, f], de[f]);
      }
      form.setFieldValue(['tr', l, 'isDraft'], false);
    }
    message.success(t('products.copiedFromGerman'));
  };

  const translate = () => {
    if (!id) return;
    custom(
      { url: `/api/v1/admin/products/${id}/translate-draft`, method: 'post', values: {} },
      {
        onSuccess: () => {
          message.success(t('products.translateDone'));
          void refetch();
        },
      },
    );
  };

  const Wrapper = id ? Edit : Create;
  const body = (
    <Form form={form} layout="vertical" onFinish={submit} initialValues={{ status: 'DRAFT', badge: 'none', stock: 0, sort: 0, featured: false, isUnique: false, foodSafe: false, showProcess: true, variants: [] }}>
      {missing.length > 0 && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={t('products.missingLocales', { locales: missing.join(', ').toUpperCase() })} />
      )}
      <Row gutter={24}>
        <Col xs={24} xl={16}>
          <Card
            title={t('products.texts')}
            extra={
              <Space wrap>
                <Button onClick={copyFromGerman}>{t('products.copyGerman')}</Button>
                <Button icon={<TranslationOutlined />} onClick={translate} loading={translating} disabled={!id} title={id ? undefined : t('products.saveFirst')}>
                  {t('products.translateDraft')}
                </Button>
              </Space>
            }
            style={{ marginBottom: 24 }}
          >
            <Tabs
              items={LOCALES.map((l) => ({
                key: l,
                forceRender: true,
                label: (
                  <span>
                    {t(`locales.${l}`)} {missing.includes(l) && <Tag color="orange">!</Tag>}
                  </span>
                ),
                children: <LocaleFields locale={l} />,
              }))}
            />
          </Card>
          <Card title={t('fields.variants')} style={{ marginBottom: 24 }}>
            <Form.List name="variants">
              {(fields, { add, remove }) => (
                <>
                  {fields.map((f) => (
                    <Row key={f.key} gutter={8} align="bottom" style={{ borderBottom: '1px solid #ecdfd3', marginBottom: 12 }}>
                      <Form.Item name={[f.name, 'id']} hidden>
                        <Input />
                      </Form.Item>
                      <Col xs={12} md={4}>
                        <Form.Item name={[f.name, 'option']} label={t('fields.option')} rules={[{ required: true }]}>
                          <Select options={[{ value: 'finish', label: t('fields.finish') }, { value: 'size', label: t('fields.height') }]} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} md={5}>
                        <Form.Item name={[f.name, 'sku']} label={t('fields.sku')} rules={[{ required: true }]}>
                          <Input />
                        </Form.Item>
                      </Col>
                      <Col xs={12} md={4}>
                        <Form.Item name={[f.name, 'priceDeltaEur']} label={t('fields.priceDelta')}>
                          <InputNumber step={0.5} style={{ width: '100%' }} />
                        </Form.Item>
                      </Col>
                      <Col xs={12} md={3}>
                        <Form.Item name={[f.name, 'stock']} label={t('fields.stock')} rules={[{ required: true }]}>
                          <InputNumber min={0} style={{ width: '100%' }} />
                        </Form.Item>
                      </Col>
                      {LOCALES.map((l) => (
                        <Col xs={8} md={2} key={l} style={{ minWidth: 120 }}>
                          <Form.Item name={[f.name, 'labels', l]} label={`${t('fields.label')} ${l.toUpperCase()}`} rules={l === 'de' ? [{ required: true }] : []}>
                            <Input dir={l === 'ar' ? 'rtl' : 'ltr'} />
                          </Form.Item>
                        </Col>
                      ))}
                      <Col>
                        <Form.Item>
                          <Button danger icon={<DeleteOutlined />} aria-label={t('products.remove')} onClick={() => remove(f.name)} />
                        </Form.Item>
                      </Col>
                    </Row>
                  ))}
                  <Button icon={<PlusOutlined />} onClick={() => add({ option: 'finish', priceDeltaEur: 0, stock: 0, labels: {} })}>
                    {t('products.addVariant')}
                  </Button>
                </>
              )}
            </Form.List>
          </Card>
          <Card title={t('fields.images')} style={{ marginBottom: 24 }}>
            <ImageManager value={images} onChange={setImages} />
          </Card>
        </Col>
        <Col xs={24} xl={8}>
          <Card title={t('products.general')} style={{ marginBottom: 24 }}>
            <Form.Item name="status" label={t('fields.status')}>
              <Select options={['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((s) => ({ value: s, label: t(`status.${s}`) }))} />
            </Form.Item>
            <Form.Item name="sku" label={t('fields.sku')} rules={[{ required: true, min: 2 }]}>
              <Input />
            </Form.Item>
            <Form.Item name="categoryId" label={t('fields.category')}>
              <Select options={categorySelect.options} allowClear />
            </Form.Item>
            <Row gutter={12}>
              <Col span={12}>
                <Form.Item name="priceEur" label={t('fields.price')} rules={[{ required: true }]}>
                  <InputNumber min={0} step={1} precision={2} addonAfter="€" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="compareAtEur" label={t('fields.compareAt')}>
                  <InputNumber min={0} precision={2} addonAfter="€" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="stock" label={t('fields.stock')} rules={[{ required: true }]}>
                  <InputNumber min={0} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="sort" label={t('fields.sort')}>
                  <InputNumber style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="badge" label={t('fields.badge')}>
              <Select options={['none', 'NEW', 'BESTSELLER', 'HANDMADE'].map((b) => ({ value: b, label: t(`badge.${b}`) }))} />
            </Form.Item>
            <Form.Item name="finish" label={t('fields.finish')}>
              <Select allowClear options={['natural', 'lacquered', 'antique'].map((f) => ({ value: f, label: t(`finish.${f}`) }))} />
            </Form.Item>
            <Space size="large">
              <Form.Item name="featured" label={t('fields.featured')} valuePropName="checked">
                <Switch />
              </Form.Item>
              <Form.Item name="isUnique" label={t('fields.isUnique')} valuePropName="checked">
                <Switch />
              </Form.Item>
              <Form.Item name="foodSafe" label={t('fields.foodSafe')} valuePropName="checked">
                <Switch />
              </Form.Item>
            </Space>
          </Card>
          <Card title={t('products.dimensions')} style={{ marginBottom: 24 }}>
            <Row gutter={12}>
              {(['heightCm', 'widthCm', 'depthCm'] as const).map((f) => (
                <Col span={8} key={f}>
                  <Form.Item name={f} label={t(`fields.${f.replace('Cm', '')}`)}>
                    <InputNumber min={0} step={0.5} style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              ))}
            </Row>
            <Form.Item name="weightG" label={t('fields.weight')}>
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="showProcess" label={t('fields.showProcess')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="videoUrl" label={t('fields.videoUrl')} extra={t('products.videoHint')}>
              <VideoField />
            </Form.Item>
          </Card>
        </Col>
      </Row>
    </Form>
  );

  return (
    <Wrapper isLoading={!!id && isLoading} saveButtonProps={{ onClick: () => form.submit(), loading: updating || creating }}>
      {body}
    </Wrapper>
  );
}

function LocaleFields({ locale }: { locale: L }) {
  const t = useTranslate();
  const form = Form.useFormInstance();
  const values = Form.useWatch(['tr', locale], form) as Record<string, string> | undefined;
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const n = (f: string) => ['tr', locale, f];
  return (
    <div dir={dir}>
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Form.Item name={n('name')} label={t('fields.name')} rules={locale === 'de' ? [{ required: true }] : []}>
            <Input />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name={n('slug')} label={t('fields.slug')}>
            <Input dir="ltr" placeholder="auto" />
          </Form.Item>
        </Col>
      </Row>
      <Form.Item name={n('subtitle')} label={t('fields.subtitle')}>
        <Input />
      </Form.Item>
      <Form.Item name={n('description')} label={t('fields.description')}>
        <Input.TextArea rows={5} />
      </Form.Item>
      <Row gutter={16}>
        <Col xs={24} md={8}>
          <Form.Item name={n('material')} label={t('fields.material')}>
            <Input />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item name={n('manufacturing')} label={t('fields.manufacturing')}>
            <Input />
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item name={n('finishLabel')} label={t('fields.finishLabel')}>
            <Input />
          </Form.Item>
        </Col>
      </Row>
      <Form.Item name={n('care')} label={t('fields.care')}>
        <Input.TextArea rows={3} />
      </Form.Item>
      <Form.Item name={n('safetyInfo')} label={t('fields.safetyInfo')}>
        <Input.TextArea rows={3} />
      </Form.Item>
      <Form.Item name={n('seoTitle')} label={t('fields.seoTitle')}>
        <Input showCount maxLength={200} />
      </Form.Item>
      <Form.Item name={n('seoDescription')} label={t('fields.seoDescription')}>
        <Input.TextArea rows={2} showCount maxLength={320} />
      </Form.Item>
      <SeoPreview
        title={values?.seoTitle || values?.name || ''}
        description={values?.seoDescription || values?.description || ''}
        path={`/${locale}/p/${values?.slug || '…'}`}
      />
      <Form.Item name={n('isDraft')} valuePropName="checked" style={{ marginTop: 12 }}>
        <Checkbox>{t('products.draft')}</Checkbox>
      </Form.Item>
    </div>
  );
}

const IMAGE_URL = /\.(webp|gif|png|jpe?g|avif)(\?|$)/i;

/** Product video: upload straight from the phone/computer (MP4, MOV, WebM, GIF) or paste a link. */
function VideoField({ value, onChange }: { value?: string | null; onChange?: (v: string | null) => void }) {
  const t = useTranslate();
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await http<AdminMedia>('/admin/media', { method: 'POST', formData: fd });
      onChange?.(data.url);
      message.success(t('products.videoUploaded'));
    } catch (e) {
      message.error((e as Error).message ?? 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Space direction="vertical" style={{ width: '100%' }}>
      {value &&
        (IMAGE_URL.test(value) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 8 }} />
        ) : (
          <video src={value} controls playsInline style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 8 }} />
        ))}
      <Space wrap>
        <Upload
          accept="video/mp4,video/quicktime,video/webm,image/gif,.mp4,.mov,.m4v,.webm,.gif"
          showUploadList={false}
          beforeUpload={(file) => {
            void upload(file);
            return false;
          }}
        >
          <Button icon={<UploadOutlined />} loading={busy}>
            {t('products.videoUpload')}
          </Button>
        </Upload>
        {value && (
          <Button danger icon={<DeleteOutlined />} onClick={() => onChange?.(null)}>
            {t('products.videoRemove')}
          </Button>
        )}
      </Space>
      <Input type="url" dir="ltr" value={value ?? ''} onChange={(e) => onChange?.(e.target.value || null)} placeholder="https://" />
    </Space>
  );
}
