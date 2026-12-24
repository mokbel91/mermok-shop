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
  from?: string;
  messageId?: string;
  inReplyTo?: string;
}

const QUEUE = 'email';

/** Notifications to the shop itself: the customer is the Reply-To, never the shop inbox. */
const SHOP_TEMPLATES: ReadonlySet<TemplateName> = new Set(['orderNewShop', 'inquiryNewShop', 'withdrawalNewShop', 'securityAlert']);

/** "Mermok <vertrieb@mermok.de>" → "vertrieb@mermok.de" */
export function addressOf(value: string | undefined | null): string {
  if (!value) return '';
  const m = /<([^>]+)>/.exec(value);
  return (m ? m[1] : value).trim().toLowerCase();
}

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
    if (addressOf(this.notifyFrom) === addressOf(this.shopInbox)) {
      this.logger.warn(
        `Shop notifications are sent from the shop inbox itself (${this.shopInbox}). Some mail clients then ` +
          'reply to the shop inbox instead of the customer. Set MAIL_NOTIFY_FROM to a different address.',
      );
    }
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

  /** Sender of shop-internal notifications (falls back to MAIL_FROM). */
  get notifyFrom(): string {
    return this.config.get('MAIL_NOTIFY_FROM', { infer: true }) || this.config.get('MAIL_FROM', { infer: true });
  }

  /** The shop's own mailbox addresses – never a valid customer recipient. */
  get ownAddresses(): Set<string> {
    return new Set(
      [
        this.config.get('MAIL_FROM', { infer: true }),
        this.shopInbox,
        this.config.get('MAIL_NOTIFY_FROM', { infer: true }),
        this.config.get('IMAP_USER', { infer: true }),
      ]
        .map(addressOf)
        .filter(Boolean),
    );
  }

  isOwnAddress(email: string) {
    return this.ownAddresses.has(addressOf(email));
  }

  /** Message-ID for a mail we send ourselves (stored with the conversation to avoid re-importing it). */
  newMessageId() {
    const domain = addressOf(this.config.get('MAIL_FROM', { infer: true })).split('@')[1] || 'mermok.de';
    return `<${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}@${domain}>`;
  }

  /** Queue an email. Never throws: a failed email must not fail the customer's request. */
  async send(
    template: TemplateName,
    to: string,
    locale: Locale,
    data: Record<string, unknown>,
    options?: { replyTo?: string; immediate?: boolean; messageId?: string; inReplyTo?: string },
  ) {
    const isShop = SHOP_TEMPLATES.has(template);
    if (!isShop && this.isOwnAddress(to)) {
      // a customer mail must never be addressed to our own mailbox (FR: replies go to the customer)
      const err = new Error(`Refusing to send customer email ${template} to the shop's own address ${to}`);
      this.logger.error(err.message);
      if (options?.immediate) throw err;
      return;
    }
    const customerEmail = typeof data.email === 'string' ? data.email : undefined;
    const job: EmailJob = {
      template,
      to,
      locale,
      data: isShop && customerEmail
        ? { ...data, adminUrl: `${this.config.get('ADMIN_URL', { infer: true })}/communications/show/${encodeURIComponent(customerEmail)}` }
        : data,
      // shop notifications: Reply-To = customer; customer mails: Reply-To = shop inbox
      replyTo: isShop ? (options?.replyTo ?? customerEmail) : (options?.replyTo ?? this.shopInbox),
      from: isShop ? this.notifyFrom : undefined,
      messageId: options?.messageId,
      inReplyTo: options?.inReplyTo,
    };

    try {
      if (this.boss && !options?.immediate) {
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
      // immediate = the caller (admin) must know the mail did not go out
      if (options?.immediate) throw e;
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
        from: job.from ?? this.config.get('MAIL_FROM', { infer: true }),
        replyTo: job.replyTo ?? this.shopInbox,
        messageId: job.messageId,
        inReplyTo: job.inReplyTo,
        references: job.inReplyTo,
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