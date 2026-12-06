import { z } from 'zod';
import { DELIVERY_METHODS, INQUIRY_TOPICS } from './orders';
import { LOCALES } from './locales';

export const localeSchema = z.enum(LOCALES);

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(''));

/** German address; PLZ = 5 digits (FR-28). */
export const addressSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  company: optionalText(120),
  street: z.string().trim().min(2).max(120),
  houseNumber: z.string().trim().min(1).max(12),
  addressLine2: optionalText(120),
  postalCode: z.string().trim().regex(/^\d{5}$/),
  city: z.string().trim().min(1).max(80),
  country: z.literal('DE'),
  phone: optionalText(40),
});
export type Address = z.infer<typeof addressSchema>;

export const cartItemInputSchema = z.object({
  productId: z.string().min(1),
  variantIds: z.array(z.string().min(1)).max(4).optional(),
  quantity: z.number().int().min(1).max(99),
});
export type CartItemInput = z.infer<typeof cartItemInputSchema>;

export const checkoutRequestSchema = z.object({
  email: z.string().trim().email(),
  locale: localeSchema,
  shippingAddress: addressSchema,
  billingSameAsShipping: z.boolean().default(true),
  billingAddress: addressSchema.optional(),
  deliveryMethod: z.enum(DELIVERY_METHODS),
  giftWrap: z.boolean().default(false),
  note: optionalText(1000),
  customerType: z.enum(['PRIVATE', 'BUSINESS']).optional(),
  vatId: optionalText(30),
  acceptTerms: z.literal(true),
  newsletter: z.boolean().optional(),
});
export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;

export const inquirySchema = z.object({
  topic: z.enum(INQUIRY_TOPICS).default('GENERAL'),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email(),
  productId: z.string().optional().nullable(),
  orderNumber: optionalText(40),
  message: z.string().trim().min(5).max(5000),
  locale: localeSchema.default('de'),
  website: z.string().max(0).optional(), // honeypot
});
export type InquiryInput = z.infer<typeof inquirySchema>;

export const withdrawalSchema = z.object({
  orderNumber: z.string().trim().min(3).max(40),
  email: z.string().trim().email(),
  name: z.string().trim().min(1).max(120),
  items: optionalText(2000),
  reason: optionalText(2000),
  locale: localeSchema.default('de'),
  website: z.string().max(0).optional(), // honeypot
});
export type WithdrawalInput = z.infer<typeof withdrawalSchema>;

export const newsletterSchema = z.object({
  email: z.string().trim().email(),
  locale: localeSchema.default('de'),
});
export type NewsletterInput = z.infer<typeof newsletterSchema>;
