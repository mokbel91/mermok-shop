import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'node:crypto';
import type { Locale } from '@mermok/shared';
import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

/** Double opt-in newsletter (FR-43). */
@Injectable()
export class NewsletterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async subscribe(email: string, locale: Locale) {
    const normalized = email.toLowerCase();
    const existing = await this.prisma.newsletterSubscriber.findUnique({ where: { email: normalized } });
    if (existing?.confirmedAt) return;
    const token = randomBytes(24).toString('base64url');
    await this.prisma.newsletterSubscriber.upsert({
      where: { email: normalized },
      update: { token, locale },
      create: { email: normalized, token, locale },
    });
 const url = `${this.config.get('WEB_URL', { infer: true }) || 'https://mermok.de'}/${locale}/newsletter?token=${token}`;
    await this.notifications.send('newsletterConfirm', normalized, locale, { url });
  }

  async confirm(token: string) {
    const sub = await this.prisma.newsletterSubscriber.findUnique({ where: { token } });
    if (!sub) throw new NotFoundException('errors.notFound');
    await this.prisma.newsletterSubscriber.update({ where: { id: sub.id }, data: { confirmedAt: new Date() } });
    return { ok: true };
  }

  async unsubscribe(token: string) {
    await this.prisma.newsletterSubscriber.deleteMany({ where: { token } });
    return { ok: true };
  }
}
