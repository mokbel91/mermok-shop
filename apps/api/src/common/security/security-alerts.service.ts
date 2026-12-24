import { Injectable, Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { NotificationsService } from '../../modules/notifications/notifications.service';

const QUIET = 60 * 60_000; // at most one email per kind of alert per hour

/**
 * Emails the shop inbox when the login guard sees an attack (account or IP locked, many accounts tried
 * from one IP). The "security:" log lines stay the detailed record; the email only says something happened.
 */
@Injectable()
export class SecurityAlertsService {
  private readonly log = new Logger('Security');
  private readonly lastSent = new Map<string, number>();

  constructor(private readonly moduleRef: ModuleRef) {}

  alert(kind: string, detail: string) {
    const now = Date.now();
    if (now - (this.lastSent.get(kind) ?? 0) < QUIET) return;
    this.lastSent.set(kind, now);
    // resolved lazily: the notifications module is not needed (and not loaded) in unit tests
    let mail: NotificationsService;
    try {
      mail = this.moduleRef.get(NotificationsService, { strict: false });
    } catch {
      return;
    }
    void mail
      .send('securityAlert', mail.shopInbox, 'de', { kind, detail, at: new Date(now).toISOString() })
      .catch((e: Error) => this.log.warn(`security alert email failed: ${e.message}`));
  }
}
