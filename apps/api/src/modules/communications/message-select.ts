import type { Prisma } from '@prisma/client';

/** Fields of a conversation message returned to Polpo Admin. */
export const MESSAGE_SELECT = {
  id: true,
  orderId: true,
  inquiryId: true,
  withdrawalId: true,
  direction: true,
  subject: true,
  body: true,
  source: true,
  createdAt: true,
  user: { select: { name: true } },
} satisfies Prisma.OrderMessageSelect;
