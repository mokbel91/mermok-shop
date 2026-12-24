import { formatPrice, type Locale, dirOf, formatDate } from '@mermok/shared';
import type { I18nService } from 'nestjs-i18n';

export type TemplateName =
  | 'passwordReset'
  | 'verifyEmail'
  | 'orderReceived'
  | 'orderNewShop'
  | 'orderConfirmed'
  | 'orderAwaitingPayment'
  | 'orderPaid'
  | 'orderShipped'
  | 'orderCompleted'
  | 'orderCancelled'
  | 'orderMessage'
  | 'customerMessage'
  | 'orderStatus'
  | 'withdrawalReceipt'
  | 'withdrawalNewShop'
  | 'inquiryReceived'
  | 'inquiryNewShop'
  | 'newsletterConfirm'
  | 'securityAlert';

export interface OrderEmailData {
  number: string;
  createdAt: string;
  items: Array<{ name: string; variantLabel?: string | null; quantity: number; unitPriceCents: number }>;
  subtotalCents: number;
  shippingCents: number;
  giftWrapCents: number;
  vatIncludedCents: number;
  totalCents: number;
  trackingNo?: string | null;
  customerName?: string;
  note?: string | null;
  bankDetails?: string;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function layout(locale: Locale, title: string, bodyHtml: string, footer: string) {
  const dir = dirOf(locale);
  return `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><title>${esc(title)}</title></head>
<body style="margin:0;background:#fbf7f2;font-family:Jost,'IBM Plex Sans Arabic',Arial,sans-serif;color:#2a211c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf7f2;padding:32px 0"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="padding:28px 32px;border-bottom:1px solid #e6d6c8;font-family:'Cormorant Garamond',Georgia,serif;font-size:24px;letter-spacing:.08em;font-weight:600">MERMOK</td></tr>
<tr><td style="padding:32px;font-size:15px;line-height:24px;color:#4b3f37">
<h1 style="font-family:'Cormorant Garamond',Georgia,serif;font-weight:500;font-size:28px;line-height:34px;color:#2a211c;margin:0 0 16px">${esc(title)}</h1>
${bodyHtml}
</td></tr>
<tr><td style="padding:20px 32px;background:#f5ece3;font-size:12px;line-height:18px;color:#76675c">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function orderTable(locale: Locale, d: OrderEmailData, t: (k: string) => string) {
  const rows = d.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid #e6d6c8">${i.quantity} × ${esc(i.name)}${
          i.variantLabel ? ` <span style="color:#76675c">(${esc(i.variantLabel)})</span>` : ''
        }</td><td style="padding:8px 0;border-bottom:1px solid #e6d6c8;text-align:end">${formatPrice(
          i.unitPriceCents * i.quantity,
          locale,
        )}</td></tr>`,
    )
    .join('');
  const line = (label: string, cents: number, bold = false) =>
    `<tr><td style="padding:4px 0;${bold ? 'font-weight:600;color:#2a211c' : ''}">${esc(label)}</td><td style="padding:4px 0;text-align:end;${
      bold ? 'font-weight:600;color:#2a211c' : ''
    }">${formatPrice(cents, locale)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;font-size:14px">${rows}
${line(t('email.subtotal'), d.subtotalCents)}
${line(t('email.shipping'), d.shippingCents)}
${d.giftWrapCents ? line(t('email.giftWrap'), d.giftWrapCents) : ''}
${line(t('email.total'), d.totalCents, true)}
<tr><td colspan="2" style="padding:4px 0;color:#76675c;font-size:12px">${esc(t('email.vatIncluded'))} ${formatPrice(
    d.vatIncludedCents,
    locale,
  )}</td></tr></table>`;
}

const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${esc(href)}" style="display:inline-block;background:#2a211c;color:#fbf7f2;text-decoration:none;padding:14px 28px;border-radius:999px;font-weight:500">${esc(
    label,
  )}</a></p>`;

/** Shop notification footer: explicit "reply to customer" (mailto) + link to the conversation in Polpo Admin. */
function shopActions(data: Record<string, unknown>, subject: string) {
  const email = typeof data.email === 'string' ? data.email : '';
  if (!email) return '';
  const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Re: ${subject}`)}`;
  return (
    `<p style="margin:0 0 12px">Antworten an: <a href="${esc(mailto)}">${esc(email)}</a></p>` +
    (data.adminUrl ? button(String(data.adminUrl), 'In Polpo Admin antworten') : '')
  );
}

function stripHtml(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<\/(p|tr|h1)>/g, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s+/g, '\n')
    .trim();
}

/**
 * Manual checkout: bank transfer with the order number as payment reference.
 * Bank details come from the admin settings; until they are filled in, a neutral note is shown.
 */
function paymentBlock(locale: Locale, order: OrderEmailData, t: (k: string, o?: Record<string, unknown>) => string) {
  const lines = [
    `<b>${esc(t('email.payment.title'))}</b>`,
    `${esc(t('email.payment.amount'))} <b>${formatPrice(order.totalCents, locale)}</b>`,
    `${esc(t('email.payment.reference'))} <b dir="ltr">${esc(order.number)}</b>`,
    order.bankDetails ? esc(order.bankDetails).replace(/\n/g, '<br>') : esc(t('email.payment.bankPending')),
    esc(t('email.payment.after')),
  ];
  return `<p style="margin:0 0 12px;padding:14px 16px;background:#f5ece3;border-radius:12px">${lines.join('<br>')}</p>`;
}

export function renderEmail(
  i18n: I18nService,
  name: TemplateName,
  locale: Locale,
  data: Record<string, unknown>,
): RenderedEmail {
  const t = (key: string, args?: Record<string, unknown>) =>
    i18n.t(`common.${key}`, { lang: locale, args }) as string;
  const footer = esc(t('email.footer'));
  const p = (s: string) => `<p style="margin:0 0 12px">${s}</p>`;
  let subject = '';
  let body = '';
  const order = data as unknown as OrderEmailData;

  switch (name) {
    case 'verifyEmail':
      subject = t('email.verifyEmail.subject');
      body = p(esc(t('email.verifyEmail.body'))) + button(String(data.url), t('email.verifyEmail.cta'));
      break;
    case 'passwordReset':
      subject = t('email.passwordReset.subject');
      body = p(esc(t('email.passwordReset.body'))) + button(String(data.url), t('email.passwordReset.cta'));
      break;
    case 'orderReceived':
      subject = t('email.orderReceived.subject', { number: order.number });
      body =
        p(esc(t('email.orderReceived.intro', { number: order.number }))) +
        orderTable(locale, order, t) +
        paymentBlock(locale, order, t) +
        p(esc(t('email.orderReceived.next')));
      break;
    case 'orderNewShop':
      subject = `Neue Bestellanfrage ${order.number}`;
      body =
        p(`Eingegangen am ${esc(formatDate(order.createdAt, 'de'))} von ${esc(data.email)}.`) +
        orderTable('de', order, (k) => i18n.t(`common.${k}`, { lang: 'de' }) as string) +
        (order.note ? p(`Notiz: ${esc(order.note)}`) : '') +
        shopActions(data, subject);
      break;
    case 'orderConfirmed':
    case 'orderAwaitingPayment':
      subject = t('email.orderConfirmed.subject', { number: order.number });
      body =
        p(esc(t('email.orderConfirmed.intro', { number: order.number }))) +
        orderTable(locale, order, t) +
        paymentBlock(locale, order, t);
      break;
    case 'orderPaid':
      subject = t('email.orderPaid.subject', { number: order.number });
      body = p(esc(t('email.orderPaid.body', { number: order.number })));
      break;
    case 'orderShipped':
      subject = t('email.orderShipped.subject', { number: order.number });
      body =
        p(esc(t('email.orderShipped.body', { number: order.number }))) +
        (order.trackingNo
          ? button(
              `https://www.dhl.de/de/privatkunden/pakete-empfangen/verfolgen.html?piececode=${encodeURIComponent(
                order.trackingNo,
              )}`,
              t('email.orderShipped.cta'),
            ) + p(`${esc(t('email.orderShipped.tracking'))}: ${esc(order.trackingNo)}`)
          : '') +
        p(esc(t('email.withdrawalHint')));
      break;
    case 'orderCompleted':
      subject = t('email.orderCompleted.subject', { number: order.number });
      body = p(esc(t('email.orderCompleted.body')));
      break;
    case 'orderCancelled':
      subject = t('email.orderCancelled.subject', { number: order.number });
      body = p(esc(t('email.orderCancelled.body', { number: order.number })));
      break;
    case 'orderMessage':
      subject = t('email.orderMessage.subject', { number: String(data.number) });
      body =
        (data.customerName ? p(esc(t('email.orderMessage.greeting', { name: data.customerName }))) : '') +
        p(esc(data.message).replace(/\n/g, '<br>')) +
        p(esc(t('email.orderMessage.reply')));
      break;
    case 'customerMessage':
      subject = data.subject ? String(data.subject) : t('email.customerMessage.subject');
      body =
        (data.customerName ? p(esc(t('email.orderMessage.greeting', { name: data.customerName }))) : '') +
        p(esc(data.message).replace(/\n/g, '<br>')) +
        p(esc(t('email.orderMessage.reply')));
      break;
    case 'orderStatus':
      subject = t('email.orderStatus.subject', { number: String(data.number) });
      body =
        p(esc(t('email.orderStatus.intro', { number: String(data.number) }))) +
        p(`<strong>${esc(t(`email.orderStatus.labels.${String(data.status)}`))}</strong>`) +
        (data.trackingNo ? p(esc(t('email.orderStatus.tracking', { trackingNo: String(data.trackingNo) }))) : '') +
        p(esc(t('email.orderStatus.reply')));
      break;
    case 'withdrawalReceipt':
      subject = t('email.withdrawalReceipt.subject', { number: data.orderNumber });
      body =
        p(esc(t('email.withdrawalReceipt.body', { number: data.orderNumber }))) +
        p(`${esc(t('email.withdrawalReceipt.receivedAt'))}: <b>${esc(
          new Date(String(data.receivedAt)).toLocaleString(locale === 'de' ? 'de-DE' : locale === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { timeZone: 'Europe/Berlin' }),
        )}</b>`) +
        (data.items ? p(`${esc(t('email.withdrawalReceipt.items'))}: ${esc(data.items)}`) : '');
      break;
    case 'withdrawalNewShop':
      subject = `Widerruf eingegangen: ${String(data.orderNumber)}`;
      body = p(`${esc(data.name)} (${esc(data.email)}) hat den Vertrag ${esc(data.orderNumber)} widerrufen.`) +
        (data.items ? p(`Artikel: ${esc(data.items)}`) : '') +
        (data.reason ? p(`Grund: ${esc(data.reason)}`) : '') +
        shopActions(data, subject);
      break;
    case 'inquiryReceived':
      subject = t('email.inquiryReceived.subject');
      body = p(esc(t('email.inquiryReceived.body', { name: data.name })));
      break;
    case 'securityAlert':
      subject = 'Sicherheitshinweis: verdächtige Anmeldeversuche';
      body =
        p(esc(data.detail)) +
        p(`Zeit: ${esc(new Date(String(data.at)).toLocaleString('de-DE', { timeZone: 'Europe/Berlin' }))}`) +
        p('Details stehen im API-Log (Zeilen mit „security:“). Pro Art von Hinweis kommt höchstens eine E-Mail pro Stunde.');
      break;
    case 'inquiryNewShop':
      subject = `Neue Anfrage (${String(data.topic)}) von ${String(data.name)}`;
      body =
        p(`${esc(data.name)} &lt;${esc(data.email)}&gt;`) +
        p(esc(data.message).replace(/\n/g, '<br>')) +
        shopActions(data, subject);
      break;
    case 'newsletterConfirm':
      subject = t('email.newsletterConfirm.subject');
      body = p(esc(t('email.newsletterConfirm.body'))) + button(String(data.url), t('email.newsletterConfirm.cta'));
      break;
  }

  const html = layout(locale, subject, body, footer);
  return { subject, html, text: stripHtml(body) };
}
