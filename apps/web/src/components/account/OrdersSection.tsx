'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useEffect, useState } from 'react';
import { formatDate, type Locale, type OrderDto, type OrderStatus } from '@mermok/shared';
import { Link } from '@/i18n/navigation';
import { api } from '@/lib/client-api';
import { usePrice } from '@/components/ui/Price';
import { formatAddressLines } from '@/components/checkout/checkoutState';
import s from './account.module.css';

const BADGE: Record<OrderStatus, string> = {
  NEW: 'badge-w',
  CONFIRMED: '',
  AWAITING_PAYMENT: 'badge-w',
  PAID: '',
  SHIPPED: '',
  COMPLETED: 'badge-g',
  CANCELLED: 'badge-m',
};

/** Orders & status with expandable detail and the withdrawal link (FR-35, §356a BGB). */
export function OrdersSection({ email, onShowAddresses }: { email: string; onShowAddresses: () => void }) {
  const t = useTranslations('account.orders');
  const tw = useTranslations('account.withdrawal');
  const tc = useTranslations('cart');
  const locale = useLocale() as Locale;
  const price = usePrice();
  const [orders, setOrders] = useState<OrderDto[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    api<OrderDto[]>('/me/orders', { locale })
      .then(setOrders)
      .catch(() => setOrders([]));
  }, [locale]);

  if (!orders) return <p className="body" role="status">{t('loading')}</p>;

  const withdrawable = (o: OrderDto) => !['CANCELLED'].includes(o.status);

  return (
    <>
      <section className="sum" aria-labelledby="orders-title">
        <div className={s.head}>
          <h2 className="h3" id="orders-title">
            {t('title')}
          </h2>
          <span className="cap">{t('count', { count: orders.length })}</span>
        </div>
        {orders.length === 0 ? (
          <div>
            <p className="body">{t('empty')}</p>
            <Link className="btn btn-s btn-sm" href="/shop" style={{ marginTop: 16 }}>
              {t('emptyCta')}
            </Link>
          </div>
        ) : (
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">{t('number')}</th>
                  <th scope="col">{t('date')}</th>
                  <th scope="col" className="hide-m">
                    {t('items')}
                  </th>
                  <th scope="col">{t('total')}</th>
                  <th scope="col">{t('status')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('details')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const first = o.items[0]?.name ?? '';
                  const more = o.items.length - 1;
                  const isOpen = open === o.id;
                  return (
                    <Fragment key={o.id}>
                      <tr>
                        <td>
                          <b>{o.number}</b>
                        </td>
                        <td>{formatDate(o.createdAt, locale, { day: '2-digit', month: '2-digit', year: 'numeric' })}</td>
                        <td className="hide-m">{more > 0 ? t('more', { first, count: more }) : first}</td>
                        <td>{price(o.totalCents)}</td>
                        <td>
                          <span className={`badge ${BADGE[o.status]}`}>{t(`statusLabel.${o.status}`)}</span>
                        </td>
                        <td>
                          <button className="lnk" type="button" aria-expanded={isOpen} aria-controls={`od-${o.id}`} onClick={() => setOpen(isOpen ? null : o.id)}>
                            {isOpen ? t('hide') : t('details')}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr id={`od-${o.id}`}>
                          <td colSpan={6}>
                            <div className={s.detail}>
                              <div>
                                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }} className="sm">
                                  {o.items.map((it, i) => (
                                    <li key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                                      <span>
                                        {it.quantity} × {it.name}
                                        {it.variantLabel ? ` (${it.variantLabel})` : ''}
                                      </span>
                                      <span>{price(it.unitPriceCents * it.quantity)}</span>
                                    </li>
                                  ))}
                                </ul>
                                <div className="sr">
                                  <span>{tc('shipping', { method: tc(`methods.${o.deliveryMethod}`) })}</span>
                                  <span>{o.shippingCents === 0 ? tc('free') : price(o.shippingCents)}</span>
                                </div>
                                {o.giftWrapCents > 0 && (
                                  <div className="sr">
                                    <span>{tc('giftWrapLine')}</span>
                                    <span>{price(o.giftWrapCents)}</span>
                                  </div>
                                )}
                                <div className="sr" style={{ fontWeight: 600, color: 'var(--color-ink-900)' }}>
                                  <span>{tc('total')}</span>
                                  <span>{price(o.totalCents)}</span>
                                </div>
                              </div>
                              <div className="sm" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                <b style={{ color: 'var(--color-ink-900)' }}>{t('deliveryTo')}</b>
                                <span>{formatAddressLines(o.shippingAddress).join(', ')}</span>
                                {o.trackingNo && (
                                  <span>
                                    {t('tracking')}: <b>{o.trackingNo}</b>
                                  </span>
                                )}
                                {withdrawable(o) && (
                                  <Link className="btn btn-s btn-sm" style={{ marginTop: 10, alignSelf: 'flex-start' }} href={{ pathname: '/withdrawal', query: { order: o.number, email: o.email } }}>
                                    {t('withdraw')}
                                  </Link>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <div className="g2">
        <div className="sum">
          <h2 className="h4">{t('addressesTitle')}</h2>
          <p className="sm" style={{ margin: '8px 0 12px' }}>
            {t('addressesText')}
          </p>
          <button type="button" className="lnk" onClick={onShowAddresses}>
            {t('editAddresses')}
          </button>
        </div>
        <div className="sum">
          <h2 className="h4">{tw('title')}</h2>
          <p className="sm" style={{ margin: '8px 0 12px' }}>
            {tw('text')}
          </p>
          <Link className="btn btn-s btn-sm" href={{ pathname: '/withdrawal', query: { email } }}>
            {tw('cta')}
          </Link>
        </div>
      </div>
    </>
  );
}
