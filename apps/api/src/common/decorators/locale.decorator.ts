import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { toLocale, type Locale } from '@mermok/shared';
import type { Request } from 'express';

/**
 * Resolve the content locale: ?locale= → ?lang= → Accept-Language → de.
 */
export const ReqLocale = createParamDecorator((_: unknown, ctx: ExecutionContext): Locale => {
  const req = ctx.switchToHttp().getRequest<Request>();
  const q = (req.query.locale ?? req.query.lang) as string | undefined;
  if (q) return toLocale(q);
  return toLocale(req.headers['accept-language']);
});
