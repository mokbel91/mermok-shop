/**
 * Reply to a withdrawal (cancellation / return), written in the customer's language from the
 * options chosen in Polpo Admin. Staff check and edit the text before sending.
 */
export const RETURN_METHODS = ['LABEL', 'SELF', 'NONE'] as const;
export const REFUND_METHODS = ['ORIGINAL', 'BANK', 'PAYPAL', 'NONE'] as const;

export interface WithdrawalReplyInput {
  locale: string;
  orderNumber: string;
  returnMethod?: string | null;
  refundMethod?: string | null;
  refundCents?: number | null;
  note?: string | null;
}

type Lang = 'de' | 'en' | 'ar';

const TEXT: Record<
  Lang,
  {
    received: (n: string) => string;
    ret: Record<string, string>;
    refund: Record<string, string>;
    amount: (a: string) => string;
    timing: string;
    bye: string;
  }
> = {
  de: {
    received: (n) => `wir haben Ihren Widerruf zur Bestellung ${n} erhalten.`,
    ret: {
      LABEL:
        'Rücksendung: Wir senden Ihnen ein kostenloses DHL-Retourenetikett per E-Mail. Bitte verpacken Sie die Ware gut und legen Sie die Bestellnummer bei.',
      SELF: 'Rücksendung: Bitte senden Sie die Ware gut verpackt innerhalb von 14 Tagen an folgende Adresse zurück und legen Sie die Bestellnummer bei:\n\n[Rücksendeadresse]',
      NONE: 'Ihre Bestellung wurde noch nicht versendet – eine Rücksendung ist nicht nötig. Wir stornieren die Bestellung.',
    },
    refund: {
      ORIGINAL: 'Erstattung: auf dem ursprünglichen Zahlungsweg.',
      BANK: 'Erstattung: per Überweisung. Bitte teilen Sie uns dafür Ihre IBAN und den Kontoinhaber mit.',
      PAYPAL: 'Erstattung: über PayPal an die PayPal-Adresse, mit der Sie bezahlt haben.',
      NONE: 'Da noch keine Zahlung eingegangen ist, ist keine Erstattung nötig.',
    },
    amount: (a) => `Erstattungsbetrag: ${a}`,
    timing:
      'Die Erstattung erfolgt spätestens 14 Tage nach Eingang Ihres Widerrufs; wir können sie zurückhalten, bis die Ware bei uns eingegangen ist.',
    bye: 'Mit freundlichen Grüßen\nMermok',
  },
  en: {
    received: (n) => `we have received your withdrawal for order ${n}.`,
    ret: {
      LABEL:
        'Return: we will email you a free DHL return label. Please pack the goods well and include the order number.',
      SELF: 'Return: please send the goods back, well packed, within 14 days to the following address and include the order number:\n\n[return address]',
      NONE: 'Your order has not been shipped yet, so no return is needed. We are cancelling the order.',
    },
    refund: {
      ORIGINAL: 'Refund: using the original payment method.',
      BANK: 'Refund: by bank transfer. Please send us your IBAN and the account holder’s name.',
      PAYPAL: 'Refund: via PayPal to the PayPal account you paid with.',
      NONE: 'As no payment has been received yet, no refund is needed.',
    },
    amount: (a) => `Refund amount: ${a}`,
    timing:
      'The refund is made no later than 14 days after we received your withdrawal; we may withhold it until the goods have arrived back with us.',
    bye: 'Kind regards\nMermok',
  },
  ar: {
    received: (n) => `استلمنا طلب العدول عن الطلب ${n}.`,
    ret: {
      LABEL:
        'الإرجاع: سنرسل لك ملصق إرجاع DHL مجاني عبر البريد الإلكتروني. يرجى تغليف المنتج جيداً ووضع رقم الطلب مع الشحنة.',
      SELF: 'الإرجاع: يرجى إعادة المنتج مغلفاً جيداً خلال 14 يوماً إلى العنوان التالي مع وضع رقم الطلب:\n\n[عنوان الإرجاع]',
      NONE: 'لم يتم شحن طلبك بعد، لذلك لا حاجة لإرجاع أي شيء. سنقوم بإلغاء الطلب.',
    },
    refund: {
      ORIGINAL: 'استرداد المبلغ: بنفس طريقة الدفع الأصلية.',
      BANK: 'استرداد المبلغ: بتحويل بنكي. يرجى إرسال رقم IBAN واسم صاحب الحساب.',
      PAYPAL: 'استرداد المبلغ: عبر PayPal إلى الحساب الذي دفعت منه.',
      NONE: 'لم يتم استلام أي دفعة بعد، لذلك لا حاجة لاسترداد أي مبلغ.',
    },
    amount: (a) => `المبلغ المسترد: ${a}`,
    timing:
      'يتم رد المبلغ خلال 14 يوماً كحد أقصى من استلام طلب العدول، ويجوز لنا تأجيله حتى يصلنا المنتج.',
    bye: 'مع التحية\nمرموك',
  },
};

export function withdrawalReply(i: WithdrawalReplyInput): string {
  const lang: Lang = i.locale === 'en' || i.locale === 'ar' ? i.locale : 'de';
  const x = TEXT[lang];
  const money =
    i.refundCents != null
      ? new Intl.NumberFormat(lang === 'ar' ? 'ar-u-nu-latn' : lang === 'en' ? 'en-GB' : 'de-DE', {
          style: 'currency',
          currency: 'EUR',
        }).format(i.refundCents / 100)
      : null;
  // the e-mail template already greets the customer by name
  const parts = [x.received(i.orderNumber).replace(/^./, (c) => c.toUpperCase())];
  if (i.returnMethod && x.ret[i.returnMethod]) parts.push(x.ret[i.returnMethod]);
  if (i.refundMethod && x.refund[i.refundMethod]) {
    parts.push(
      x.refund[i.refundMethod] + (money && i.refundMethod !== 'NONE' ? `\n${x.amount(money)}` : ''),
    );
    if (i.refundMethod !== 'NONE') parts.push(x.timing);
  }
  if (i.note?.trim()) parts.push(i.note.trim());
  parts.push(x.bye);
  return parts.join('\n\n');
}
