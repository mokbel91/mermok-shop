'use client';

import { Authenticated, useOne, useTranslate } from '@refinedev/core';
import { Button, Spin } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import type { OrderItemSnapshot } from '@mermok/shared';
import { dateTime } from '@/lib/format';

interface Order {
  id: string;
  number: string;
  createdAt: string;
  deliveryMethod: string;
  giftWrap?: boolean;
  giftWrapCents: number;
  note: string | null;
  items: OrderItemSnapshot[];
  shippingAddress: Record<string, string>;
}

/** Packing slip – no prices, printable on A4. */
export default function PackingSlip() {
  const t = useTranslate();
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useOne<Order>({ resource: 'orders', id });
  const o = data?.data;

  useEffect(() => {
    if (o) setTimeout(() => window.print(), 300);
  }, [o]);

  return (
    <Authenticated key="print" redirectOnFail="/login">
      {isLoading || !o ? (
        <Spin style={{ display: 'block', marginTop: 80 }} />
      ) : (
        <div className="mk-print">
          <div className="no-print" style={{ textAlign: 'end', marginBottom: 16 }}>
            <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
              {t('orders.print')}
            </Button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mark.svg" alt="Mermok" width={56} height={48} />
            <div style={{ textAlign: 'end' }}>
              <h1 style={{ margin: 0, fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 500 }}>{t('orders.packingSlip')}</h1>
              <div>
                <b>{o.number}</b>
              </div>
              <div>{dateTime(o.createdAt)}</div>
              <div>{o.deliveryMethod}</div>
            </div>
          </div>
          <div style={{ margin: '32px 0' }}>
            <b>{t('fields.shippingAddress')}</b>
            <address style={{ fontStyle: 'normal', lineHeight: 1.6 }}>
              {o.shippingAddress.company && <div>{o.shippingAddress.company}</div>}
              {o.shippingAddress.vatId && <div>USt-IdNr. / VAT ID: {o.shippingAddress.vatId}</div>}
              <div>
                {o.shippingAddress.firstName} {o.shippingAddress.lastName}
              </div>
              <div>
                {o.shippingAddress.street} {o.shippingAddress.houseNumber}
              </div>
              {o.shippingAddress.addressLine2 && <div>{o.shippingAddress.addressLine2}</div>}
              <div>
                {o.shippingAddress.postalCode} {o.shippingAddress.city}
              </div>
              <div>{o.shippingAddress.country}</div>
            </address>
          </div>
          <table>
            <thead>
              <tr>
                <th>{t('orders.qty')}</th>
                <th>{t('fields.sku')}</th>
                <th>{t('fields.name')}</th>
                <th>✓</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i) => (
                <tr key={`${i.sku}-${i.variantLabel ?? ''}`}>
                  <td>{i.quantity}</td>
                  <td>{i.sku}</td>
                  <td>
                    {i.name}
                    {i.variantLabel ? ` · ${i.variantLabel}` : ''}
                  </td>
                  <td>☐</td>
                </tr>
              ))}
            </tbody>
          </table>
          {o.giftWrapCents > 0 && (
            <p style={{ marginTop: 16 }}>
              <b>{t('fields.giftWrap')}</b>
            </p>
          )}
          {o.note && (
            <p style={{ marginTop: 16, whiteSpace: 'pre-wrap' }}>
              <b>{t('fields.customerNote')}:</b> {o.note}
            </p>
          )}
        </div>
      )}
    </Authenticated>
  );
}
