import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env';

/**
 * Calls the storefront's signed revalidation webhook after editors publish,
 * so statically generated pages refresh on demand. Fire-and-forget.
 */
@Injectable()
export class RevalidateService {
  private readonly logger = new Logger(RevalidateService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  trigger(tags: string[]) {
    const internal: string | undefined = this.config.get('WEB_INTERNAL_URL', { infer: true });
    const base: string = internal || this.config.get('WEB_URL', { infer: true });
    const url = `${base.replace(/\/$/, '')}/api/revalidate`;
    fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-revalidate-secret': this.config.get('REVALIDATE_SECRET', { infer: true }),
      },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(5000),
    }).catch((e: Error) => this.logger.warn(`Revalidate ${tags.join(',')} failed: ${e.message}`));
  }
}
