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

/** e.g. MRK-2026-00042 */
export function formatOrderNumber(year: number, seq: number): string {
  return `MRK-${year}-${String(seq).padStart(5, '0')}`;
}
