import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { I18nService } from 'nestjs-i18n';
import nodemailer, { type Transporter } from 'nodemailer';
import PgBoss from 'pg-boss';
import type { Locale } from '@mermok/shared';
import type { Env } from '../../config/env';
import { renderEmail, type TemplateName } from './email-templates';

interface EmailJob {
  template: TemplateName;
  to: string;
  locale: Locale;
  data: Record<string, unknown>;
  replyTo?: string;
}

const QUEUE = 'email';

/**
 * Transactional email in the recipient's language, sent through a pg-boss queue
 * (retries, no Redis). With JOBS_ENABLED=false (tests) mails are sent inline.
 */
@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsService.name);
  private boss?: PgBoss;
  private transporter: Transporter;

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly i18n: I18nService,
  ) {
    const user = this.config.get('SMTP_USER', { infer: true });

    this.transporter = nodemailer.createTransport({
      host: this.config.get('SMTP_HOST', { infer: true }),
      port: this.config.get('SMTP_PORT', { infer: true }),
      secure: this.config.get('SMTP_PORT', { infer: true }) === 465,
      auth: user
        ? { user, pass: this.config.get('SMTP_PASS', { infer: true }) }
        : undefined,
    });
  }

  async onModuleInit() {
    if (!this.config.get('JOBS_ENABLED', { infer: true })) return;

    try {
      this.boss = new PgBoss({
        connectionString: this.config.get('DATABASE_URL', { infer: true }),
        schema: 'pgboss',
      });

      this.boss.on('error', (e) => this.logger.error(e));

      await this.boss.start();
      await this.boss.createQueue(QUEUE);

      await this.boss.work<EmailJob>(QUEUE, async (jobs) => {
        for (const job of jobs) {
          await this.deliver(job.data);
        }
      });
    } catch (e) {
      this.logger.error(
        `pg-boss unavailable, sending mail inline: ${(e as Error).message}`,
      );
      this.boss = undefined;
    }
  }

  async onModuleDestroy() {
    await this.boss?.stop({ graceful: true, timeout: 5000 }).catch(() => undefined);
  }

  get shopInbox(): string {
    return this.config.get('MAIL_SHOP_INBOX', { infer: true })
      ?? 'vertrieb@mermok.de';
  }

  /** Queue an email. Never throws: a failed email must not fail the customer's request. */
  async send(
    template: TemplateName,
    to: string,
    locale: Locale,
    data: Record<string, unknown>,
    options?: { replyTo?: string },
  ) {
    const job: EmailJob = {
      template,
      to,
      locale,
      data,
      replyTo: options?.replyTo,
    };

    try {
      if (this.boss) {
        await this.boss.send(QUEUE, job, {
          retryLimit: 5,
          retryBackoff: true,
        });
      } else {
        await this.deliver(job);
      }
    } catch (e) {
      this.logger.error(
        `Email ${template} to ${to} failed: ${(e as Error).message}`,
      );
    }
  }

  /**
   * Sends right away (no queue) and reports the real SMTP result, so staff see a
   * failure in the admin instead of a silent log line. Never throws.
   */
  async sendNow(
    template: TemplateName,
    to: string,
    locale: Locale,
    data: Record<string, unknown>,
    options?: { replyTo?: string },
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    try {
      await this.deliver({ template, to, locale, data, replyTo: options?.replyTo });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  }

  private async deliver(job: EmailJob) {
    this.logger.log(`Attempting ${job.template} to ${job.to}`);

    try {
      const { subject, html, text } = renderEmail(
        this.i18n,
        job.template,
        job.locale,
        job.data,
      );

      const result = await this.transporter.sendMail({
        from: this.config.get('MAIL_FROM', { infer: true }),
        replyTo: job.replyTo ?? this.shopInbox,
        to: job.to,
        subject,
        html,
        text,
      });

      this.logger.log(
        `Sent ${job.template} to ${job.to}. MessageId: ${result.messageId}`,
      );
    } catch (e) {
      this.logger.error(
        `Failed ${job.template} to ${job.to}: ${(e as Error).message}`,
        (e as Error).stack,
      );
      throw e;
    }
  }
}