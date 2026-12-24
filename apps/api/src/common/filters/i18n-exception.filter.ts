import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { I18nContext } from 'nestjs-i18n';
import type { Response } from 'express';

const KEY = /^(auth|errors)\.[A-Za-z.]+$/;

/**
 * Translates error messages that are i18n keys (e.g. "errors.outOfStock") into the
 * request language, and maps common Prisma errors to HTTP codes.
 */
@Catch()
export class I18nExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const i18n = I18nContext.current(host);
    const tr = (msg: string, args?: Record<string, unknown>) =>
      i18n && KEY.test(msg) ? (i18n.t(`common.${msg}`, { args }) as string) : msg;

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        return res.status(status).json({ statusCode: status, message: tr(body), code: body });
      }
      const obj = body as Record<string, unknown>;
      const message = obj.message;
      const args = (obj.args as Record<string, unknown>) ?? undefined;
      return res.status(status).json({
        ...obj,
        statusCode: status,
        code: typeof message === 'string' && KEY.test(message) ? message : obj.code,
        // validation errors arrive as an array; keys like "errors.passwordTooShort" are translated too
        message: typeof message === 'string' ? tr(message, args) : Array.isArray(message) ? message.map((m) => (typeof m === 'string' ? tr(m, args) : m)) : message,
      });
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2025') {
        return res
          .status(HttpStatus.NOT_FOUND)
          .json({ statusCode: 404, message: tr('errors.notFound'), code: 'errors.notFound' });
      }
      if (exception.code === 'P2002') {
        return res.status(HttpStatus.CONFLICT).json({
          statusCode: 409,
          // no column names or other internals in the response (details stay in the log)
          message: 'Conflict',
          code: 'conflict',
        });
      }
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return res
      .status(HttpStatus.INTERNAL_SERVER_ERROR)
      .json({ statusCode: 500, message: 'Internal server error' });
  }
}
