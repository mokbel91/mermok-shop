import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { catchError, tap, throwError, type Observable } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import type { StaffPrincipal } from '../decorators/auth.decorators';

const WRITE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Audit log for the admin: every state-changing request made by a signed-in staff member is stored
 * (staff, method, route, entity id, HTTP status, IP). Bodies are never stored. Writing the log never
 * breaks the request itself.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly log = new Logger('Audit');

  constructor(private readonly prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (ctx.getType() !== 'http') return next.handle();
    const req = ctx.switchToHttp().getRequest<Request & { user?: StaffPrincipal | { kind: string } }>();
    const user = req.user;
    if (!WRITE.has(req.method) || !user || user.kind !== 'staff') return next.handle();
    const staff = user as StaffPrincipal;
    const write = (status: number) => {
      const params = (req.params ?? {}) as Record<string, string>;
      void this.prisma.auditLog
        .create({
          data: {
            staffId: staff.id,
            staffEmail: staff.email,
            method: req.method,
            route: String((req.route as { path?: string } | undefined)?.path ?? req.path),
            path: req.path.slice(0, 300),
            entityId: (params.id ?? params.number ?? Object.values(params)[0] ?? null)?.slice(0, 100) ?? null,
            status,
            ip: req.ip ?? null,
          },
        })
        .catch((e: unknown) => this.log.warn(`audit write failed: ${String(e)}`));
    };
    return next.handle().pipe(
      tap(() => write(ctx.switchToHttp().getResponse<Response>().statusCode)),
      catchError((err: { status?: number; getStatus?: () => number }) => {
        write(typeof err?.getStatus === 'function' ? err.getStatus() : (err?.status ?? 500));
        return throwError(() => err);
      }),
    );
  }
}
