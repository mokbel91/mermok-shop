import 'server-only';
import type { Locale, ProductDetailDto, ProductListItemDto } from '@mermok/shared';
import { getProduct, getProducts } from './api';

/** Every published product (the API pages by 48). */
export async function allProducts(locale: Locale): Promise<ProductListItemDto[]> {
  const out: ProductListItemDto[] = [];
  for (let page = 1; page <= 20; page++) {
    const res = await getProducts(locale, { sort: 'featured', pageSize: 48, page });
    out.push(...res.items);
    if (out.length >= res.total || res.items.length === 0) break;
  }
  return out;
}

/** Full product data (description etc.) for feeds; products that fail to load are skipped. */
export async function allProductDetails(locale: Locale): Promise<ProductDetailDto[]> {
  const list = await allProducts(locale);
  const details = await Promise.all(list.map((p) => getProduct(locale, p.slug).catch(() => null)));
  return details.filter((d): d is ProductDetailDto => !!d);
}

export const plain = (text: string) =>
  text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
