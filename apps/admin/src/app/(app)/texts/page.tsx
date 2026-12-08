'use client';

import { useTranslate } from '@refinedev/core';
import { SaveOutlined, UndoOutlined, UploadOutlined } from '@ant-design/icons';
import { App, Button, Card, Empty, Image, Input, Pagination, Select, Skeleton, Space, Switch, Tabs, Tag, Typography, Upload } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import type { AdminMedia } from '@/components/ImageManager';
import { uploadSiteFile } from '@/lib/siteUpload';
import { http } from '@/providers/http';

const LOCALES = ['de', 'en', 'ar'] as const;
type Loc = (typeof LOCALES)[number];
type Bundle = Record<Loc, Record<string, string>>;
interface Payload {
  defaults: Bundle;
  overrides: Bundle;
  hidden: string[];
}
type Drafts = Record<string, Partial<Record<Loc, string>>>;

const PAGE_SIZE = 10;
const IMAGE_PREFIX = 'images.';

/**
 * "Texts & images": every text and picture of the storefront can be changed here, in all three
 * languages. A change is stored on top of the original, "Restore original" removes it again.
 */
export default function TextsPage() {
  const t = useTranslate();
  const { message } = App.useApp();
  const [data, setData] = useState<Payload | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const [q, setQ] = useState('');
  const [ns, setNs] = useState<string | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [siteOrigin, setSiteOrigin] = useState('');

  const load = async () => {
    try {
      const { data: d } = await http<Payload>('/admin/texts');
      setData(d);
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  useEffect(() => {
    void load();
    setSiteOrigin(window.location.origin.replace('//admin.', '//'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const defOf = (l: Loc, key: string) => data?.defaults[l][key] ?? data?.defaults.en[key] ?? '';
  const curOf = (l: Loc, key: string) => data?.overrides[l][key] ?? defOf(l, key);
  const valueOf = (l: Loc, key: string) => drafts[key]?.[l] ?? curOf(l, key);
  const hiddenSet = useMemo(() => new Set(data?.hidden ?? []), [data]);
  const isEdited = (key: string) => LOCALES.some((l) => data?.overrides[l][key] !== undefined && data?.overrides[l][key] !== defOf(l, key));
  const isModified = (key: string) => isEdited(key) || hiddenSet.has(key);

  const allKeys = useMemo(
    () => (data ? [...new Set([...Object.keys(data.defaults.en), ...Object.keys(data.defaults.de), ...Object.keys(data.defaults.ar)])] : []),
    [data],
  );
  const textKeys = useMemo(() => allKeys.filter((k) => !k.startsWith(IMAGE_PREFIX)), [allKeys]);
  const imageKeys = useMemo(() => allKeys.filter((k) => k.startsWith(IMAGE_PREFIX)), [allKeys]);
  const namespaces = useMemo(() => [...new Set(textKeys.map((k) => k.split('.')[0]))], [textKeys]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return textKeys.filter((k) => {
      if (ns && k.split('.')[0] !== ns) return false;
      if (!needle) return true;
      return (
        k.toLowerCase().includes(needle) ||
        LOCALES.some((l) => (data.overrides[l][k] ?? data.defaults[l][k] ?? '').toLowerCase().includes(needle))
      );
    });
  }, [data, textKeys, q, ns]);

  const save = async (key: string) => {
    const d = drafts[key];
    if (!data || !d) return;
    const items: Array<{ locale: Loc; key: string; value: string }> = [];
    const resets: Loc[] = [];
    for (const l of LOCALES) {
      const v = d[l];
      if (v === undefined || v === curOf(l, key)) continue;
      if (v === defOf(l, key) && !hiddenSet.has(key)) resets.push(l);
      else items.push({ locale: l, key, value: v });
    }
    setBusy(key);
    try {
      if (items.length) await http('/admin/texts', { method: 'PUT', body: { items } });
      for (const l of resets) await http(`/admin/texts?key=${encodeURIComponent(key)}&locale=${l}`, { method: 'DELETE' });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      await load();
      message.success(t('texts.saved'));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const reset = async (key: string) => {
    setBusy(key);
    try {
      await http(`/admin/texts?key=${encodeURIComponent(key)}`, { method: 'DELETE' });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      await load();
      message.success(t('texts.resetDone'));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const setVisible = async (key: string, visible: boolean) => {
    setBusy(key);
    try {
      await http('/admin/texts/visibility', { method: 'PUT', body: { key, hidden: !visible } });
      await load();
      message.success(t(visible ? 'texts.shown' : 'texts.hiddenDone'));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const upload = async (key: string, file: Blob) => {
    setBusy(key);
    try {
      let url: string;
      if (file.type === 'image/gif' || file.type.startsWith('video/')) {
        url = await uploadSiteFile(file); // animated GIF and video go to disk untouched
      } else {
        const fd = new FormData();
        fd.append('file', file);
        url = (await http<AdminMedia>('/admin/media', { method: 'POST', formData: fd })).data.url;
      }
      await http('/admin/texts', { method: 'PUT', body: { items: LOCALES.map((locale) => ({ locale, key, value: url })) } });
      await load();
      message.success(t('texts.saved'));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!data) return <Skeleton active />;

  const textRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const imgSrc = (v: string) => (v.startsWith('/') ? siteOrigin + v : v);

  const textsTab = (
    <>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search
          allowClear
          placeholder={t('texts.search')}
          style={{ width: 320 }}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
        />
        <Select
          allowClear
          placeholder={t('texts.allSections')}
          style={{ width: 200 }}
          value={ns}
          onChange={(v) => {
            setNs(v);
            setPage(1);
          }}
          options={namespaces.map((n) => ({ value: n, label: n }))}
        />
        <Typography.Text type="secondary">{filtered.length} / {textKeys.length}</Typography.Text>
      </Space>
      <Typography.Paragraph type="secondary">{t('texts.hint')}</Typography.Paragraph>
      {textRows.length === 0 && <Empty />}
      <Space direction="vertical" size={12} style={{ width: '100%' }}>
        {textRows.map((key) => {
          const dirty = LOCALES.some((l) => drafts[key]?.[l] !== undefined && drafts[key]?.[l] !== curOf(l, key));
          return (
            <Card
              key={key}
              size="small"
              title={
                <Space>
                  <Typography.Text code>{key}</Typography.Text>
                  {isEdited(key) && <Tag color="gold">{t('texts.modified')}</Tag>}
                  {hiddenSet.has(key) && <Tag>{t('texts.hidden')}</Tag>}
                </Space>
              }
              extra={
                <Space>
                  <Space size={6}>
                    <Switch size="small" checked={!hiddenSet.has(key)} loading={busy === key} onChange={(v) => void setVisible(key, v)} />
                    <Typography.Text type="secondary">{t('texts.visible')}</Typography.Text>
                  </Space>
                  {isModified(key) && (
                    <Button size="small" icon={<UndoOutlined />} loading={busy === key} onClick={() => void reset(key)}>
                      {t('texts.reset')}
                    </Button>
                  )}
                  <Button size="small" type="primary" icon={<SaveOutlined />} disabled={!dirty} loading={busy === key} onClick={() => void save(key)}>
                    {t('texts.save')}
                  </Button>
                </Space>
              }
            >
              <Space direction="vertical" size={8} style={{ width: '100%' }}>
                {LOCALES.map((l) => (
                  <div key={l} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <Tag style={{ marginTop: 4, minWidth: 34, textAlign: 'center' }}>{l.toUpperCase()}</Tag>
                    <Input.TextArea
                      dir={l === 'ar' ? 'rtl' : 'ltr'}
                      autoSize={{ minRows: 1, maxRows: 8 }}
                      value={valueOf(l, key)}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [key]: { ...prev[key], [l]: e.target.value } }))}
                    />
                  </div>
                ))}
              </Space>
            </Card>
          );
        })}
      </Space>
      {filtered.length > PAGE_SIZE && (
        <Pagination style={{ marginTop: 16 }} current={page} pageSize={PAGE_SIZE} total={filtered.length} showSizeChanger={false} onChange={setPage} />
      )}
    </>
  );

  const imagesTab = (
    <>
      <Typography.Paragraph type="secondary">{t('texts.imageHint')}</Typography.Paragraph>
      <Space wrap size={16} align="start">
        {imageKeys.map((key) => {
          const slot = key.slice(IMAGE_PREFIX.length);
          const current = curOf('en', key);
          return (
            <Card key={key} size="small" style={{ width: 260 }} title={t(`texts.slots.${slot}`, slot)} extra={isModified(key) ? <Tag color="gold">{t('texts.modified')}</Tag> : null}>
              {/\.(mp4|webm|mov)(\?|$)/i.test(current) ? (
                <video src={imgSrc(current)} muted controls playsInline style={{ width: '100%', height: 160, objectFit: 'cover' }} />
              ) : (
                <Image src={imgSrc(current)} alt="" width="100%" height={160} style={{ objectFit: 'cover' }} />
              )}
              <Space style={{ marginTop: 12 }} wrap>
                <Upload
                  accept={slot === 'video' ? 'image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp,image/avif,image/gif'}
                  showUploadList={false}
                  customRequest={({ file }) => void upload(key, file as Blob)}
                >
                  <Button icon={<UploadOutlined />} loading={busy === key}>
                    {t('texts.upload')}
                  </Button>
                </Upload>
                {isModified(key) && (
                  <Button icon={<UndoOutlined />} disabled={busy === key} onClick={() => void reset(key)}>
                    {t('texts.reset')}
                  </Button>
                )}
              </Space>
            </Card>
          );
        })}
      </Space>
    </>
  );

  return (
    <Card title={t('texts.title')}>
      <Tabs
        items={[
          { key: 'texts', label: t('texts.tabTexts'), children: textsTab },
          { key: 'images', label: t('texts.tabImages'), children: imagesTab },
        ]}
      />
    </Card>
  );
}
