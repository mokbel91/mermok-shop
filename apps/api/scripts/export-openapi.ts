/* Writes the OpenAPI spec to apps/api/openapi.json (run in CI to detect API drift). */
process.env.JOBS_ENABLED = 'false';
import { NestFactory } from '@nestjs/core';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppModule } from '../src/app.module';
import { buildOpenApi } from '../src/main';

async function run() {
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  const doc = buildOpenApi(app);
  const out = join(__dirname, '..', 'openapi.json');
  writeFileSync(out, JSON.stringify(doc, null, 2));
  await app.close();
  console.log(`OpenAPI written to ${out} (${Object.keys(doc.paths).length} paths)`);
}

void run();
