import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ORDER_NUMBER_PATTERN } from '@mermok/shared';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import type { Env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { addressOf, NotificationsService } from '../notifications/notifications.service';

const ORDER_NO = ORDER_NUMBER_PATTERN;
const MAX_BODY = 20_000;

/** Removes the quoted history below a reply so each message is stored once. */
export function stripQuoted(text: string): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  for (const line of lines) {
    if (
      /^\s*(On .+ wrote:|Am .+ schrieb .+:|-{3,}\s*(Original Message|Ursprüngliche Nachricht)\s*-{3,})\s*$/i.test(
        line,
      ) ||
      (/^\s*(From|Von):\s.+/.test(line) &&
        out.length > 0 &&
        /^\s*$/.test(out[out.length - 1] ?? ''))
    ) {
      break;
    }
    if (/^\s*>/.test(line)) continue;
    out.push(line);
  }
  return out.join('\n').trim();
}

/**
 * Optional import of the shop mailbox (IMAP) into Polpo Admin → Communication, so earlier e-mail
 * conversations and customer replies to notification e-mails end up in the same history.
 * Only mails to/from known customers (orders, inquiries, accounts) are imported; Message-ID dedupes.
 */
@Injectable()
export class MailImportService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MailImportService.name);
  private timer?: NodeJS.Timeout;
  private running: Promise<{ imported: number; scanned: number }> | null = null;
  lastRun: { at: string; imported: number; scanned: number; error?: string } | null = null;

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  get configured() {
    return !!(
      this.config.get('IMAP_HOST', { infer: true }) &&
      this.config.get('IMAP_USER', { infer: true }) &&
      this.config.get('IMAP_PASS', { infer: true })
    );
  }

  onModuleInit() {
    if (!this.configured || !this.config.get('JOBS_ENABLED', { infer: true })) return;
    const minutes = Math.max(1, this.config.get('IMAP_SYNC_MINUTES', { infer: true }));
    const run = () => void this.sync().catch(() => undefined);
    setTimeout(run, 30_000).unref();
    this.timer = setInterval(run, minutes * 60_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  status() {
    return { configured: this.configured, running: !!this.running, lastRun: this.lastRun };
  }

  /** Runs one import; concurrent calls share the running import. */
  sync() {
    if (!this.configured)
      throw new ServiceUnavailableException(
        'IMAP is not configured (IMAP_HOST, IMAP_USER, IMAP_PASS)',
      );
    this.running ??= this.doSync()
      .then((r) => {
        this.lastRun = { at: new Date().toISOString(), ...r };
        return r;
      })
      .catch((e: Error) => {
        this.logger.error(`Mail import failed: ${e.message}`);
        this.lastRun = { at: new Date().toISOString(), imported: 0, scanned: 0, error: e.message };
        throw e;
      })
      .finally(() => (this.running = null));
    return this.running;
  }

  private async doSync() {
    const client = new ImapFlow({
      host: this.config.get('IMAP_HOST', { infer: true })!,
      port: this.config.get('IMAP_PORT', { infer: true }),
      secure: this.config.get('IMAP_SECURE', { infer: true }),
      auth: {
        user: this.config.get('IMAP_USER', { infer: true })!,
        pass: this.config.get('IMAP_PASS', { infer: true })!,
      },
      logger: false,
    });
    const since = new Date(
      Date.now() - this.config.get('IMAP_IMPORT_DAYS', { infer: true }) * 24 * 3600 * 1000,
    );
    let imported = 0;
    let scanned = 0;

    await client.connect();
    try {
      const folders = await this.resolveFolders(client);
      for (const folder of folders) {
        const lock = await client.getMailboxLock(folder);
        try {
          const uids = (await client.search({ since }, { uid: true })) || [];
          // envelopes first: only download mails we have not stored yet
          const candidates: Array<{ uid: number; messageId: string }> = [];
          if (uids.length > 0) {
            for await (const m of client.fetch(
              uids,
              { uid: true, envelope: true },
              { uid: true },
            )) {
              const messageId = m.envelope?.messageId || `<${folder}:${m.uid}@imap>`;
              candidates.push({ uid: m.uid, messageId });
            }
          }
          scanned += candidates.length;
          const known = new Set(
            (
              await this.prisma.orderMessage.findMany({
                where: { externalId: { in: candidates.map((c) => c.messageId) } },
                select: { externalId: true },
              })
            ).map((m) => m.externalId),
          );
          for (const c of candidates) {
            if (known.has(c.messageId)) continue;
            const msg = await client.fetchOne(String(c.uid), { source: true }, { uid: true });
            if (!msg || !msg.source) continue;
            if (await this.store(msg.source, c.messageId)) imported++;
          }
        } finally {
          lock.release();
        }
      }
    } finally {
      await client.logout().catch(() => undefined);
    }
    await this.rethreadGeneral();
    this.logger.log(`Mail import: ${imported} new of ${scanned} scanned`);
    return { imported, scanned };
  }

  /** "Sent" also matches the server's special-use \Sent folder (e.g. "Gesendete Elemente"). */
  private async resolveFolders(client: ImapFlow) {
    const wanted = this.config
      .get('IMAP_FOLDERS', { infer: true })
      .split(',')
      .map((f) => f.trim())
      .filter(Boolean);
    const boxes = await client.list();
    const result = new Set<string>();
    for (const w of wanted) {
      const exact = boxes.find((b) => b.path.toLowerCase() === w.toLowerCase());
      const special = boxes.find((b) => b.specialUse?.toLowerCase() === `\\${w.toLowerCase()}`);
      const path = exact?.path ?? special?.path;
      if (path) result.add(path);
      else this.logger.warn(`IMAP folder "${w}" not found`);
    }
    return [...result];
  }

  /** Replies imported before threading existed ("Re: …" in general messages) move to the thread they answer. */
  private async rethreadGeneral() {
    const loose = await this.prisma.orderMessage.findMany({
      where: { source: 'EMAIL', direction: 'IN', orderId: null, inquiryId: null, withdrawalId: null },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: { id: true, email: true, subject: true, createdAt: true },
    });
    for (const m of loose) {
      if (!m.subject || !/^\s*(re|aw|antw|sv|رد)\s*:/i.test(m.subject)) continue;
      const lastOut = await this.prisma.orderMessage.findFirst({
        where: {
          email: m.email,
          direction: 'OUT',
          createdAt: { lte: m.createdAt, gte: new Date(m.createdAt.getTime() - 60 * 24 * 3600 * 1000) },
          OR: [{ orderId: { not: null } }, { inquiryId: { not: null } }, { withdrawalId: { not: null } }],
        },
        orderBy: { createdAt: 'desc' },
        select: { orderId: true, inquiryId: true, withdrawalId: true },
      });
      if (lastOut) await this.prisma.orderMessage.update({ where: { id: m.id }, data: lastOut });
    }
  }

  /**
   * Which conversation a mail belongs to, so a reply shows up under the message it answers:
   * 1. In-Reply-To / References header → the thread of the message we sent (we store our Message-IDs)
   * 2. order number (MRK-…) in subject or body, if that order belongs to this customer
   * 3. the thread of our most recent message to this customer (last 60 days)
   * otherwise: general messages.
   */
  private async findThread(
    customerEmail: string,
    subject: string | null,
    body: string,
    inReplyTo?: string,
    references?: string | string[],
  ): Promise<{ orderId: string | null; inquiryId: string | null; withdrawalId: string | null }> {
    const refs = [inReplyTo, ...(Array.isArray(references) ? references : references ? references.split(/\s+/) : [])]
      .map((r) => r?.trim())
      .filter((r): r is string => !!r);
    if (refs.length > 0) {
      const parent = await this.prisma.orderMessage.findFirst({
        where: { externalId: { in: refs }, email: customerEmail },
        orderBy: { createdAt: 'desc' },
        select: { orderId: true, inquiryId: true, withdrawalId: true },
      });
      if (parent && (parent.orderId || parent.inquiryId || parent.withdrawalId)) return parent;
    }

    const number = ((subject && ORDER_NO.exec(subject)?.[0]) || ORDER_NO.exec(body)?.[0])?.toUpperCase();
    if (number) {
      // an open withdrawal for this order wins: the conversation is about cancelling / returning it
      const wd = await this.prisma.withdrawal.findFirst({
        where: { orderNumber: number.toUpperCase(), email: customerEmail, processedAt: null },
        orderBy: { receivedAt: 'desc' },
        select: { id: true },
      });
      if (wd) return { orderId: null, inquiryId: null, withdrawalId: wd.id };
      const order = await this.prisma.orderRequest.findFirst({
        where: { number: number.toUpperCase(), email: customerEmail },
        select: { id: true },
      });
      if (order) return { orderId: order.id, inquiryId: null, withdrawalId: null };
    }

    if (subject && /^\s*(re|aw|antw|sv|رد)\s*:/i.test(subject)) {
      const lastOut = await this.prisma.orderMessage.findFirst({
        where: {
          email: customerEmail,
          direction: 'OUT',
          createdAt: { gte: new Date(Date.now() - 60 * 24 * 3600 * 1000) },
          OR: [{ orderId: { not: null } }, { inquiryId: { not: null } }, { withdrawalId: { not: null } }],
        },
        orderBy: { createdAt: 'desc' },
        select: { orderId: true, inquiryId: true, withdrawalId: true },
      });
      if (lastOut) return lastOut;
    }
    return { orderId: null, inquiryId: null, withdrawalId: null };
  }

  private async store(source: Buffer, messageId: string): Promise<boolean> {
    const mail = await simpleParser(source);
    const from = addressOf(mail.from?.value[0]?.address);
    const toList = [mail.to, mail.cc]
      .flatMap((a) => (Array.isArray(a) ? a : a ? [a] : []))
      .flatMap((a) => a.value.map((v) => addressOf(v.address)))
      .filter(Boolean);

    const outgoing = this.notifications.isOwnAddress(from);
    // OUT: first recipient that is not our own mailbox; IN: the sender
    const customerEmail = outgoing ? toList.find((a) => !this.notifications.isOwnAddress(a)) : from;
    // shop-internal notifications (shop → shop) have no customer and are skipped
    if (!customerEmail || this.notifications.isOwnAddress(customerEmail)) return false;

    // only known customers – keeps spam and newsletters out of the conversation history
    const [order, inquiry, customer] = await Promise.all([
      this.prisma.orderRequest.findFirst({ where: { email: customerEmail }, select: { id: true } }),
      this.prisma.inquiry.findFirst({ where: { email: customerEmail }, select: { id: true } }),
      this.prisma.customer.findUnique({ where: { email: customerEmail }, select: { id: true } }),
    ]);
    if (!order && !inquiry && !customer) return false;

    const subject = mail.subject?.slice(0, 300) || null;
    const text =
      mail.text ?? (typeof mail.html === 'string' ? mail.html.replace(/<[^>]+>/g, ' ') : '');
    const body = (stripQuoted(text) || text).slice(0, MAX_BODY).trim();
    if (!body) return false;

    const thread = await this.findThread(customerEmail, subject, body, mail.inReplyTo, mail.references);
    const direction = outgoing ? 'OUT' : 'IN';

    try {
      await this.prisma.orderMessage.create({
        data: {
          email: customerEmail,
          orderId: thread.orderId,
          inquiryId: thread.inquiryId,
          withdrawalId: thread.withdrawalId,
          direction,
          subject,
          body,
          source: 'EMAIL',
          externalId: messageId,
          createdAt: mail.date ?? new Date(),
        },
      });
      // the customer answered: the inquiry needs attention again
      if (thread.inquiryId && direction === 'IN') {
        await this.prisma.inquiry.updateMany({ where: { id: thread.inquiryId, status: { not: 'OPEN' } }, data: { status: 'OPEN' } });
      }
      return true;
    } catch {
      return false; // unique externalId: imported concurrently
    }
  }
}
