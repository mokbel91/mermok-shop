import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Env } from '../../config/env';

/**
 * Object storage: local disk in development (served by the API at /media),
 * Cloudflare R2 / any S3 API in production. Same keys either way.
 */
@Injectable()
export class StorageService {
  private s3?: S3Client;
  private readonly driver: 'local' | 's3';
  private readonly root = join(process.cwd(), 'uploads');

  constructor(private readonly config: ConfigService<Env, true>) {
    this.driver = this.config.get('STORAGE_DRIVER', { infer: true });
    if (this.driver === 's3') {
      this.s3 = new S3Client({
        region: this.config.get('S3_REGION', { infer: true }),
        endpoint: this.config.get('S3_ENDPOINT', { infer: true }),
        credentials: {
          accessKeyId: this.config.get('S3_ACCESS_KEY', { infer: true }) ?? '',
          secretAccessKey: this.config.get('S3_SECRET_KEY', { infer: true }) ?? '',
        },
      });
    }
  }

  get isLocal(): boolean {
    return this.driver === 'local';
  }

  publicUrl(key: string): string {
    return `${this.config.get('MEDIA_PUBLIC_URL', { infer: true }).replace(/\/$/, '')}/${key}`;
  }

  async put(key: string, body: Buffer, contentType: string) {
    if (this.s3) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.config.get('S3_BUCKET', { infer: true }),
          Key: key,
          Body: body,
          ContentType: contentType,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      );
      return;
    }
    const path = join(this.root, key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, body);
  }

  async remove(key: string) {
    if (this.s3) {
      await this.s3.send(
        new DeleteObjectCommand({ Bucket: this.config.get('S3_BUCKET', { infer: true }), Key: key }),
      );
      return;
    }
    await rm(join(this.root, key), { force: true });
  }
}
