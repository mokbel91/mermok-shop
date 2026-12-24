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
    const url = `${this.config.get('WEB_URL', { infer: true })}/api/revalidate`;
    fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-revalidate-secret': this.config.get('REVALIDATE_SECRET', { infer: true }),
      },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(5000),
    })
      // a refused call (wrong secret, or a password-protected public URL in WEB_URL) leaves the shop stale until its 5-min refresh
      .then((r) => {
        if (!r.ok) this.logger.warn(`Revalidate ${tags.join(',')} refused: HTTP ${r.status} from ${url}`);
      })
      .catch((e: Error) => this.logger.warn(`Revalidate ${tags.join(',')} failed: ${e.message}`));
  }
}
