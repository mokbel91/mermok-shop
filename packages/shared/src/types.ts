import type { Locale } from './locales';
import type { DeliveryMethod, InquiryTopic, OrderStatus } from './orders';

export type LocalizedSlugs = Partial<Record<Locale, string>>;

export interface MediaDto {
  id: string;
  url: string;
  width: number;
  height: number;
  alt: string;
}

export interface CategoryDto {
  id: string;
  key: string;
  name: string;
  slug: string;
  slugs: LocalizedSlugs;
  image?: MediaDto | null;
  productCount: number;
}

export interface VariantDto {
  id: string;
  sku: string;
  option: 'finish' | 'size';
  label: string;
  priceDeltaCents: number;
  stock: number;
}

export type ProductBadge = 'NEW' | 'BESTSELLER' | 'HANDMADE' | 'LOW_STOCK' | 'SOLD_OUT';

export interface ProductListItemDto {
  id: string;
  sku: string;
  slug: string;
  slugs: LocalizedSlugs;
  name: string;
  subtitle?: string | null;
  material: string;
  priceCents: number;
  compareAtCents?: number | null;
  /** buyable stock: product stock capped by its option groups (finish, size) */
  stock: number;
  /** true when the product has options to choose on its page (no quick add from lists) */
  hasVariants?: boolean;
  featured: boolean;
  badge?: ProductBadge | null;
  finish?: string | null;
  size?: string | null;
  createdAt: string;
  category?: { id: string; key: string; name: string; slug: string } | null;
  images: MediaDto[];
}

export interface ProcessStepDto {
  id: string;
  title: string;
  text: string;
  imageUrl?: string | null;
  videoUrl?: string | null;
}

export interface ProductDetailDto extends ProductListItemDto {
  description: string;
  care?: string | null;
  safetyInfo?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  weightG?: number | null;
  heightCm?: number | null;
  widthCm?: number | null;
  depthCm?: number | null;
  manufacturing?: string | null;
  foodSafe: boolean;
  videoUrl?: string | null;
  /** Product-specific manufacturing process; empty when hidden (showProcess off / all sections hidden). */
  processSteps: ProcessStepDto[];
  variants: VariantDto[];
  availableLocales: Locale[];
  related: ProductListItemDto[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductFacetsDto {
  finishes: string[];
  sizes: string[];
  minPriceCents: number;
  maxPriceCents: number;
}

export interface CartLineDto {
  id: string;
  productId: string;
  variantIds: string[];
  name: string;
  variantLabel?: string | null;
  material: string;
  slug: string;
  image?: MediaDto | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  stock: number;
}

export interface CartTotalsDto {
  subtotalCents: number;
  shippingCents: number;
  giftWrapCents: number;
  totalCents: number;
  vatIncludedCents: number;
  freeShippingThresholdCents: number;
  amountToFreeShippingCents: number;
}

export interface CartDto {
  id: string;
  lines: CartLineDto[];
  itemCount: number;
  deliveryMethod: DeliveryMethod;
  giftWrap: boolean;
  totals: CartTotalsDto;
}

export interface DeliveryOptionDto {
  method: DeliveryMethod;
  label: string;
  priceCents: number;
  etaDaysMin: number;
  etaDaysMax: number;
}

export interface OrderItemSnapshot {
  productId: string;
  variantIds: string[];
  slug?: string;
  sku: string;
  name: string;
  variantLabel?: string | null;
  quantity: number;
  unitPriceCents: number;
  imageUrl?: string | null;
}

export interface OrderDto {
  id: string;
  number: string;
  status: OrderStatus;
  email: string;
  totalCents: number;
  subtotalCents: number;
  shippingCents: number;
  giftWrapCents: number;
  vatIncludedCents: number;
  deliveryMethod: DeliveryMethod;
  createdAt: string;
  locale: Locale;
  trackingNo?: string | null;
  note?: string | null;
  items: OrderItemSnapshot[];
  shippingAddress: Record<string, string>;
  billingAddress?: Record<string, string> | null;
}

export interface PageDto {
  key: string;
  title: string;
  slug: string;
  slugs: LocalizedSlugs;
  body: string; // markdown
  blocks?: unknown;
  seoTitle?: string | null;
  seoDescription?: string | null;
  updatedAt: string;
}

export interface FaqItemDto {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface SiteSettingsDto {
  freeShippingThresholdCents: number;
  shippingStandardCents: number;
  shippingExpressCents: number;
  giftWrapCents: number;
  vatRate: number;
  contactEmail: string;
  contactPhone: string;
  workshopAddress: string;
  announcement: string;
  legalEntity: string;
}

export interface CustomerDto {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  locale: Locale;
  marketingConsent: boolean;
}

export interface InquiryDto {
  id: string;
  topic: InquiryTopic;
  name: string;
  email: string;
  message: string;
  createdAt: string;
}

export interface SearchSuggestionsDto {
  products: ProductListItemDto[];
  categories: CategoryDto[];
  total: number;
}
