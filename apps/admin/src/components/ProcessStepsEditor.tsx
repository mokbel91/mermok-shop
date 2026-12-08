'use client';

import { useTranslate } from '@refinedev/core';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  App,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  Upload,
} from 'antd';
import { useState } from 'react';
import { uploadSiteFile } from '@/lib/siteUpload';
import { http } from '@/providers/http';
import type { AdminMedia } from './ImageManager';

const LOCALES = ['de', 'en', 'ar'] as const;

export interface ProcessStepForm {
  id?: string;
  visible: boolean;
  imageUrl?: string | null;
  videoUrl?: string | null;
  titles: Record<string, string>;
  texts: Record<string, string>;
}

/**
 * Manufacturing process of one product: independent sections (text DE/EN/AR, image, video),
 * each with its own "show on website" switch, plus a master switch for the whole process block.
 */
export function ProcessStepsEditor() {
  const t = useTranslate();
  const form = Form.useFormInstance();
  const showProcess = Form.useWatch('showProcess', form) as boolean | undefined;

  return (
    <Card
      title={t('process.title')}
      style={{ marginBottom: 24 }}
      extra={
        <Space>
          <Typography.Text type="secondary">{t('process.showOnProductPage')}</Typography.Text>
          <Form.Item name="showProcess" valuePropName="checked" noStyle>
            <Switch />
          </Form.Item>
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">{t('process.hint')}</Typography.Paragraph>
      {showProcess === false && (
        <Tag color="orange" style={{ marginBottom: 12 }}>
          {t('process.allHidden')}
        </Tag>
      )}
      <Form.List name="processSteps">
        {(fields, { add, remove, move }) => (
          <>
            {fields.map((f, i) => (
              <StepCard
                key={f.key}
                name={f.name}
                index={i}
                count={fields.length}
                onRemove={() => remove(f.name)}
                onMove={(to) => move(i, to)}
              />
            ))}
            <Button
              type="dashed"
              icon={<PlusOutlined />}
              block
              onClick={() =>
                add({ visible: true, imageUrl: null, videoUrl: null, titles: {}, texts: {} })
              }
            >
              {t('process.add')}
            </Button>
          </>
        )}
      </Form.List>
    </Card>
  );
}

function StepCard({
  name,
  index,
  count,
  onRemove,
  onMove,
}: {
  name: number;
  index: number;
  count: number;
  onRemove: () => void;
  onMove: (to: number) => void;
}) {
  const t = useTranslate();
  const { message } = App.useApp();
  const form = Form.useFormInstance();
  const visible = Form.useWatch(['processSteps', name, 'visible'], form) as boolean | undefined;
  const imageUrl = Form.useWatch(['processSteps', name, 'imageUrl'], form) as string | undefined;
  const videoUrl = Form.useWatch(['processSteps', name, 'videoUrl'], form) as string | undefined;
  const title = Form.useWatch(['processSteps', name, 'titles', 'de'], form) as string | undefined;
  const [busy, setBusy] = useState<'image' | 'video' | null>(null);

  const uploadImage = async (file: Blob) => {
    setBusy('image');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await http<AdminMedia>('/admin/media', { method: 'POST', formData: fd });
      form.setFieldValue(['processSteps', name, 'imageUrl'], data.url);
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const uploadVideo = async (file: Blob) => {
    setBusy('video');
    try {
      form.setFieldValue(['processSteps', name, 'videoUrl'], await uploadSiteFile(file));
      message.success(t('texts.videoUploaded'));
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card
      size="small"
      style={{ marginBottom: 16, opacity: visible === false ? 0.6 : 1 }}
      title={
        <Space>
          <Tag>{index + 1}</Tag>
          {title || t('process.untitled')}
          {visible === false && <Tag icon={<EyeInvisibleOutlined />}>{t('process.hidden')}</Tag>}
        </Space>
      }
      extra={
        <Space>
          <Form.Item name={[name, 'visible']} valuePropName="checked" noStyle>
            <Switch
              checkedChildren={<EyeOutlined />}
              unCheckedChildren={<EyeInvisibleOutlined />}
            />
          </Form.Item>
          <Button
            size="small"
            icon={<ArrowUpOutlined />}
            disabled={index === 0}
            onClick={() => onMove(index - 1)}
            aria-label={t('process.up')}
          />
          <Button
            size="small"
            icon={<ArrowDownOutlined />}
            disabled={index === count - 1}
            onClick={() => onMove(index + 1)}
            aria-label={t('process.down')}
          />
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={onRemove}
            aria-label={t('buttons.delete')}
          />
        </Space>
      }
    >
      <Form.Item name={[name, 'id']} hidden>
        <Input />
      </Form.Item>
      <Tabs
        size="small"
        items={LOCALES.map((l) => ({
          key: l,
          forceRender: true,
          label: t(`locales.${l}`),
          children: (
            <div dir={l === 'ar' ? 'rtl' : 'ltr'}>
              <Form.Item
                name={[name, 'titles', l]}
                label={t('process.stepTitle')}
                rules={l === 'de' ? [{ required: true }] : []}
              >
                <Input maxLength={160} />
              </Form.Item>
              <Form.Item name={[name, 'texts', l]} label={t('process.stepText')}>
                <Input.TextArea rows={3} />
              </Form.Item>
            </div>
          ),
        }))}
      />
      <Row gutter={16}>
        <Col xs={24} md={12}>
          <Form.Item name={[name, 'imageUrl']} label={t('process.image')}>
            <Input type="url" allowClear />
          </Form.Item>
          <Space align="start">
            <Upload
              accept="image/*"
              showUploadList={false}
              customRequest={({ file }) => void uploadImage(file as Blob)}
            >
              <Button loading={busy === 'image'}>{t('process.uploadImage')}</Button>
            </Upload>
            {imageUrl && (
              <img
                src={imageUrl}
                alt=""
                style={{ height: 64, borderRadius: 6, objectFit: 'cover' }}
              />
            )}
          </Space>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item
            name={[name, 'videoUrl']}
            label={t('process.video')}
            extra={t('process.videoHint')}
          >
            <Input type="url" allowClear />
          </Form.Item>
          <Space align="start">
            <Upload
              accept="video/mp4,video/webm,video/quicktime"
              showUploadList={false}
              customRequest={({ file }) => void uploadVideo(file as Blob)}
            >
              <Button loading={busy === 'video'}>{t('texts.uploadVideo')}</Button>
            </Upload>
            {videoUrl && <video src={videoUrl} style={{ height: 64, borderRadius: 6 }} muted />}
          </Space>
        </Col>
      </Row>
    </Card>
  );
}
