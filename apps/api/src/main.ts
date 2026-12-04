import 'reflect-metadata';
import { Logger, ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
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

  SwaggerModule.setup('docs', app, buildOpenApi(app));
  app.enableShutdownHooks();
  const port = config.get('API_PORT', { infer: true });
  await app.listen(port);
  Logger.log(`Mermok API on http://localhost:${port} (docs at /docs)`, 'Bootstrap');
}

if (require.main === module) {
  void bootstrap();
}
