export const ORDER_STATUSES = [
  'NEW',
  'CONFIRMED',
  'AWAITING_PAYMENT',
  'PAID',
  'SHIPPED',
  'COMPLETED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Allowed manual transitions in the Phase 1 order-request workflow (FR-45). */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  NEW: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['AWAITING_PAYMENT', 'CANCELLED'],
  AWAITING_PAYMENT: ['PAID', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

export const DELIVERY_METHODS = ['DHL_STANDARD', 'DHL_EXPRESS'] as const;
export type DeliveryMethod = (typeof DELIVERY_METHODS)[number];

export const STAFF_ROLES = ['ADMIN', 'EDITOR', 'ORDER_DESK'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const INQUIRY_TOPICS = ['GENERAL', 'ORDER', 'CUSTOM', 'B2B'] as const;
export type InquiryTopic = (typeof INQUIRY_TOPICS)[number];

/** Legacy sequential format, e.g. MRK-2026-00042 (orders created before random codes). */
export function formatOrderNumber(year: number, seq: number): string {
  return `MRK-${year}-${String(seq).padStart(5, '0')}`;
}

/** Characters for public order codes: no 0/O, 1/I/L, so codes are easy to read and type. */
export const ORDER_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/**
 * Public order code, e.g. MRK-7KQ4-X9PM: random and hard to guess (31^8 ≈ 8.5·10^11),
 * used in emails, as the bank-transfer reference and in the admin search.
 * `randomBytes` must come from a CSPRNG (node:crypto randomBytes on the server).
 */
export function formatOrderCode(randomBytes: Uint8Array): string {
  const n = ORDER_CODE_ALPHABET.length;
  // rejection sampling keeps every character equally likely
  const limit = 256 - (256 % n);
  const out: string[] = [];
  for (const b of randomBytes) {
    if (b < limit) out.push(ORDER_CODE_ALPHABET[b % n]);
    if (out.length === 8) break;
  }
  if (out.length < 8) throw new Error('not enough random bytes');
  return `MRK-${out.slice(0, 4).join('')}-${out.slice(4).join('')}`;
}

/** Matches both the legacy (MRK-2026-00042) and the random (MRK-7KQ4-X9PM) format. */
export const ORDER_NUMBER_PATTERN = /MRK-(?:\d{4}-\d{5}|[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4})/i;

/** Delivery time in working days per shipping method – the single source for shop, checkout, API and emails. */
export const DELIVERY_DAYS = {
  DHL_STANDARD: { min: 2, max: 4 },
  DHL_EXPRESS: { min: 1, max: 2 },
} as const;
