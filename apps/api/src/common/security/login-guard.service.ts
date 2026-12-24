import { HttpException, HttpStatus, Injectable, Logger, Optional } from '@nestjs/common';
import { SecurityAlertsService } from './security-alerts.service';

interface Entry {
  failures: number[]; // timestamps of recent failures
  lockedUntil: number;
  lockouts: number; // grows the lock time progressively
}

const WINDOW = 15 * 60_000;
const ACCOUNT_LIMIT = 5; // failures per account within the window
const IP_LIMIT = 20; // failures per IP within the window (password spraying)
const IP_ACCOUNTS_ALERT = 8; // distinct accounts tried from one IP → credential stuffing warning
const BASE_LOCK = 15 * 60_000;
const MAX_LOCK = 24 * 60 * 60_000;

/**
 * Progressive lockout for logins and password-reset requests (in memory – the API runs as one
 * instance; a restart clears the counters). Errors are neutral: they never say whether the account exists.
 * Suspicious patterns are written to the log ("security:" prefix) so they can be alerted on.
 */
@Injectable()
export class LoginGuardService {
  private readonly log = new Logger('Security');
  private readonly entries = new Map<string, Entry>();
  private readonly ipAccounts = new Map<string, { at: number; accounts: Set<string> }>();

  constructor(@Optional() private readonly alerts?: SecurityAlertsService) {}

  private entry(key: string) {
    let e = this.entries.get(key);
    if (!e) {
      e = { failures: [], lockedUntil: 0, lockouts: 0 };
      this.entries.set(key, e);
    }
    return e;
  }

  private prune(now: number) {
    if (this.entries.size < 5000) return;
    for (const [k, e] of this.entries) if (e.lockedUntil < now && !e.failures.some((t) => now - t < WINDOW)) this.entries.delete(k);
    for (const [k, v] of this.ipAccounts) if (now - v.at > WINDOW) this.ipAccounts.delete(k);
  }

  /** Throws 429 while the account or the IP is locked. */
  assertAllowed(scope: string, account: string, ip?: string) {
    const now = Date.now();
    for (const key of [`${scope}:acct:${account.toLowerCase()}`, ip ? `${scope}:ip:${ip}` : '']) {
      if (!key) continue;
      const e = this.entries.get(key);
      if (e && e.lockedUntil > now) {
        throw new HttpException(
          { statusCode: 429, message: 'errors.tooManyAttempts', retryAfter: Math.ceil((e.lockedUntil - now) / 1000) },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  failure(scope: string, account: string, ip?: string) {
    const now = Date.now();
    this.prune(now);
    const acct = account.toLowerCase();
    this.bump(`${scope}:acct:${acct}`, ACCOUNT_LIMIT, now, `${scope} account ${maskEmail(acct)}`);
    if (ip) {
      this.bump(`${scope}:ip:${ip}`, IP_LIMIT, now, `${scope} ip ${ip}`);
      const seen = this.ipAccounts.get(ip);
      const set = seen && now - seen.at < WINDOW ? seen.accounts : new Set<string>();
      set.add(acct);
      this.ipAccounts.set(ip, { at: seen && now - seen.at < WINDOW ? seen.at : now, accounts: set });
      if (set.size === IP_ACCOUNTS_ALERT) {
        this.log.warn(`security: ${set.size} different accounts failed from ip ${ip} within 15 min (possible credential stuffing)`);
        this.alerts?.alert('stuffing', `${set.size} verschiedene Konten wurden innerhalb von 15 Minuten von einer IP-Adresse aus erfolglos versucht (${scope}).`);
      }
    }
  }

  success(scope: string, account: string) {
    this.entries.delete(`${scope}:acct:${account.toLowerCase()}`);
  }

  private bump(key: string, limit: number, now: number, label: string) {
    const e = this.entry(key);
    e.failures = e.failures.filter((t) => now - t < WINDOW);
    e.failures.push(now);
    if (e.failures.length >= limit) {
      e.lockouts += 1;
      const lock = Math.min(MAX_LOCK, BASE_LOCK * 2 ** (e.lockouts - 1));
      e.lockedUntil = now + lock;
      e.failures = [];
      this.log.warn(`security: locked ${label} for ${Math.round(lock / 60_000)} min after ${limit} failures`);
      this.alerts?.alert(`lock:${label.split(' ')[0]}`, `Gesperrt nach ${limit} Fehlversuchen für ${Math.round(lock / 60_000)} Minuten: ${label}.`);
    }
  }
}

function maskEmail(e: string) {
  const [u, d] = e.split('@');
  return `${(u ?? '').slice(0, 2)}***@${d ?? ''}`;
}
