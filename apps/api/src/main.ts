import 'reflect-metadata';
import { Logger, ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { NextFunction, Request, Response } from 'express';
import { join } from 'node:path';
import { AppModule } from './app.module';
import type { Env } from './config/env';

export function configureApp(app: INestApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.use(cookieParser());
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.enableCors({
    origin: config
      .get('CORS_ORIGINS', { infer: true })
      .split(',')
      .map((s) => s.trim()),
    credentials: true,
    exposedHeaders: ['x-total-count'],
  });
  // CSRF defence in depth (cookies are already SameSite=Lax): state-changing requests that come from a
  // browser must carry an Origin/Referer of our own sites. Requests without both headers (server-side
  // calls, health checks) are not browser form posts and pass.
  const allowed = new Set(
    [config.get('CORS_ORIGINS', { infer: true }), config.get('WEB_URL', { infer: true }), config.get('ADMIN_URL', { infer: true })]
      .join(',')
      .split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean),
  );
  // also accept www./admin./… sub-domains of the shop domain, so a missing env entry cannot lock out real users
  const baseHost = (() => {
    try {
      return new URL(config.get('WEB_URL', { infer: true })).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();
  const sameSite = (origin: string) => {
    try {
      const h = new URL(origin).hostname;
      // the machine itself (local development, CI tests on 127.0.0.1) is never a foreign site
      if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return true;
      return !!baseHost && (h === baseHost || h.endsWith(`.${baseHost}`));
    } catch {
      return false;
    }
  };
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const source = req.headers.origin ?? req.headers.referer;
    if (!source) return next();
    let origin = '';
    try {
      origin = new URL(String(source)).origin;
    } catch {
      origin = '';
    }
    if (allowed.has(origin) || sameSite(origin)) return next();
    res.status(403).json({ statusCode: 403, message: 'Forbidden', code: 'errors.forbiddenOrigin' });
  });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidUnknownValues: false }),
  );
  return app;
}

export function buildOpenApi(app: INestApplication) {
  const doc = new DocumentBuilder()
    .setTitle('Mermok API')
    .setDescription('Catalog, cart, order requests, content and admin endpoints')
    .setVersion('1.0')
    .addCookieAuth('mk_at')
    .addCookieAuth('mka_at')
    .build();
  return SwaggerModule.createDocument(app, doc);
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  app.set('trust proxy', 1);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Local media storage (STORAGE_DRIVER=local) is served from /media.
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/media', maxAge: '30d' });

  const production = config.get('NODE_ENV', { infer: true }) === 'production';
  // the API description is not published in production (it lists every admin route)
  if (!production) SwaggerModule.setup('docs', app, buildOpenApi(app));
  if (production) {
    // configuration checks: warn loudly, never print the values
    const weak = (v: string) => !v || v.length < 32 || v.startsWith('change-me');
    if (weak(config.get('JWT_ACCESS_SECRET', { infer: true })) || weak(config.get('JWT_REFRESH_SECRET', { infer: true }))) {
      Logger.warn('security: JWT secrets are short or still the example values – set long random values', 'Bootstrap');
    }
    if (!config.get('COOKIE_SECURE', { infer: true })) Logger.warn('security: COOKIE_SECURE is off in production', 'Bootstrap');
    if (!config.get('ADMIN_2FA_REQUIRED', { infer: true })) Logger.warn('security: ADMIN_2FA_REQUIRED is off in production', 'Bootstrap');
  }
  app.enableShutdownHooks();
  const port = config.get('API_PORT', { infer: true });
  await app.listen(port);
  Logger.log(`Mermok API on http://localhost:${port}${production ? '' : ' (docs at /docs)'}`, 'Bootstrap');
}

if (require.main === module) {
  void bootstrap();
}
