-- Manual checkout copy (data only, no schema change).
-- 1) one shipping price: DHL Standard 4,90 € (settings are the single source of truth for cart/checkout)
INSERT INTO "Setting" ("key", "value", "updatedAt") VALUES ('shippingStandardCents', '490'::jsonb, NOW())
ON CONFLICT ("key") DO UPDATE SET "value" = '490'::jsonb, "updatedAt" = NOW();
-- 2) shipping page: replaced only while it still has the old Phase-1/PayPal text (pages edited in the admin stay untouched)
UPDATE "PageTranslation" SET "body" = '## Versand innerhalb Deutschlands

| Versandart | Preis | Lieferzeit |
| --- | --- | --- |
| DHL Standard | 4,90 € (ab 100 € kostenlos) | 2–4 Werktage |
| DHL Express | 12,90 € | 1–2 Werktage |

Die Lieferzeit beginnt mit dem Zahlungseingang. Alle Sendungen sind versichert und plastikfrei verpackt.

## Zahlung per Banküberweisung (Vorkasse)

1. Sie senden Ihre Bestellung über den Shop ab.
2. Sie erhalten eine E-Mail mit dem Betrag, unserer Bankverbindung und Ihrer Bestellnummer.
3. Sie überweisen den Betrag und geben Ihre Bestellnummer als Verwendungszweck an.
4. Sobald die Zahlung eingegangen ist, versenden wir Ihre Bestellung.

Zahlungen per Karte, PayPal oder Apple Pay bieten wir derzeit nicht an.

## Rückgabe

Sie können den Kauf innerhalb von 14 Tagen nach Erhalt widerrufen. Die Rücksendung ist für Sie kostenlos – wir senden Ihnen dafür ein Rücksendeetikett.'
WHERE "locale" = 'de' AND "pageId" IN (SELECT "id" FROM "Page" WHERE "key" = 'versand')
  AND ("body" LIKE '%PayPal%' OR "body" LIKE '%Phase 1%');
UPDATE "PageTranslation" SET "body" = '## Shipping within Germany

| Method | Price | Delivery time |
| --- | --- | --- |
| DHL Standard | €4.90 (free from €100) | 2–4 business days |
| DHL Express | €12.90 | 1–2 business days |

The delivery time starts once your payment has arrived. All parcels are insured and packed plastic-free.

## Payment by bank transfer (prepayment)

1. You place your order in the shop.
2. You receive an email with the amount, our bank details and your order number.
3. You transfer the amount using your order number as the payment reference.
4. As soon as the payment has arrived, we ship your order.

We do not currently accept card, PayPal or Apple Pay payments.

## Returns

You can withdraw from your purchase within 14 days of receipt. Return shipping is free for you – we send you a return label.'
WHERE "locale" = 'en' AND "pageId" IN (SELECT "id" FROM "Page" WHERE "key" = 'versand')
  AND ("body" LIKE '%PayPal%' OR "body" LIKE '%Phase 1%');
UPDATE "PageTranslation" SET "body" = '## الشحن داخل ألمانيا

| طريقة الشحن | السعر | مدة التوصيل |
| --- | --- | --- |
| DHL قياسي | 4,90 € (مجاني من 100 €) | 2–4 أيام عمل |
| DHL سريع | 12,90 € | 1–2 يوم عمل |

تبدأ مدة التوصيل من وصول المبلغ. جميع الشحنات مؤمّنة ومغلّفة دون بلاستيك.

## الدفع بالتحويل البنكي (دفع مسبق)

1. ترسل طلبك من المتجر.
2. تصلك رسالة بها المبلغ وبيانات حسابنا البنكي ورقم طلبك.
3. تحوّل المبلغ وتكتب رقم الطلب في خانة سبب التحويل.
4. بمجرد وصول المبلغ نشحن طلبك.

لا نقبل حاليًا الدفع بالبطاقة أو PayPal أو Apple Pay.

## الإرجاع

يمكنك إلغاء الشراء خلال 14 يومًا من الاستلام. الإرجاع مجاني لك، وسنرسل لك ملصق الإرجاع.'
WHERE "locale" = 'ar' AND "pageId" IN (SELECT "id" FROM "Page" WHERE "key" = 'versand')
  AND ("body" LIKE '%PayPal%' OR "body" LIKE '%Phase 1%');
-- 3) targeted text fixes in pages and FAQ: delivery 2–4 days, no PayPal, 4,90 €
UPDATE "PageTranslation" SET "body" = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE("body", '3–5 Werktage', '2–4 Werktage'), '3–5 Werktagen', '2–4 Werktagen'), '3–5 business days', '2–4 business days'), '3–5 أيام عمل', '2–4 أيام عمل'), '4,99 €', '4,90 €'), '€4.99', '€4.90'), 'Vorkasse per Überweisung oder PayPal-Rechnung.', 'Vorkasse per Banküberweisung.'), 'Prepayment by bank transfer or PayPal invoice.', 'Prepayment by bank transfer.');
UPDATE "FaqTranslation" SET "answer" = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE("answer", '3–5 Werktage', '2–4 Werktage'), '3–5 Werktagen', '2–4 Werktagen'), '3–5 business days', '2–4 business days'), '3–5 أيام عمل', '2–4 أيام عمل'), '4,99 €', '4,90 €'), '€4.99', '€4.90'), 'Vorkasse per Überweisung oder PayPal-Rechnung.', 'Vorkasse per Banküberweisung.'), 'Prepayment by bank transfer or PayPal invoice.', 'Prepayment by bank transfer.');
