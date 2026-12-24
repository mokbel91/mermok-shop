import { Reflector } from '@nestjs/core';
import { SETUP_2FA_KEY } from '../decorators/auth.decorators';
import { RolesGuard } from '../guards/roles.guard';
import { base32Encode, openSecret, sealSecret, totpAt, verifyTotp } from './totp';
import { LoginGuardService } from './login-guard.service';
import { passwordProblem } from './password-policy';

describe('password policy', () => {
  it('needs 10 characters and refuses common or e-mail based passwords', () => {
    expect(passwordProblem('kurz123')).toBe('errors.passwordTooShort');
    expect(passwordProblem('1234567890')).toBe('errors.passwordCommon');
    expect(passwordProblem('Passwort123')).toBe('errors.passwordCommon');
    expect(passwordProblem('anna.schmidt-2027', 'anna.schmidt@example.de')).toBe('errors.passwordContainsEmail');
    expect(passwordProblem('Kupferlampe am Fenster')).toBeNull();
  });
});

describe('login guard', () => {
  it('locks an account after 5 failures and unlocks on success before that', () => {
    const g = new LoginGuardService();
    for (let i = 0; i < 4; i++) g.failure('customer', 'a@b.de', '1.1.1.1');
    expect(() => g.assertAllowed('customer', 'a@b.de', '1.1.1.1')).not.toThrow();
    g.success('customer', 'a@b.de');
    for (let i = 0; i < 5; i++) g.failure('customer', 'a@b.de', '1.1.1.1');
    expect(() => g.assertAllowed('customer', 'A@B.de', '2.2.2.2')).toThrow();
    // another account from another IP is not affected
    expect(() => g.assertAllowed('customer', 'c@d.de', '3.3.3.3')).not.toThrow();
  });

  it('locks an IP that tries many accounts (password spraying)', () => {
    const g = new LoginGuardService();
    for (let i = 0; i < 20; i++) g.failure('staff', `user${i}@x.de`, '9.9.9.9');
    expect(() => g.assertAllowed('staff', 'new@x.de', '9.9.9.9')).toThrow();
  });
});

describe('totp (RFC 6238)', () => {
  // RFC test secret "12345678901234567890"; T=59 s → 94287082 → last 6 digits
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it('matches the RFC test vector and tolerates one step of clock drift', () => {
    expect(secret).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(totpAt(secret, 1)).toBe('287082');
    expect(verifyTotp(secret, '287082', 59_000)).toBe(true);
    expect(verifyTotp(secret, '287082', 59_000 + 30_000)).toBe(true);
    expect(verifyTotp(secret, '287082', 59_000 + 90_000)).toBe(false);
    expect(verifyTotp(secret, 'abc')).toBe(false);
  });
  it('seals the secret so it can only be read with the server key', () => {
    const sealed = sealSecret(secret, 'server-key');
    expect(sealed).not.toContain(secret);
    expect(openSecret(sealed, 'server-key')).toBe(secret);
    expect(() => openSecret(sealed, 'other-key')).toThrow();
  });
});

describe('mandatory 2FA for ADMIN (RolesGuard)', () => {
  const ctx = (user: object, allowWithout2fa = false) => {
    const handler = () => undefined;
    if (allowWithout2fa) Reflect.defineMetadata(SETUP_2FA_KEY, true, handler);
    return {
      getHandler: () => handler,
      getClass: () => class {},
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as never;
  };
  const guard = new RolesGuard(new Reflector());
  const admin = { kind: 'staff', id: 'a', email: 'a@x.de', role: 'ADMIN' };

  it('blocks an ADMIN without 2FA everywhere except the setup endpoints', () => {
    expect(() => guard.canActivate(ctx({ ...admin, needs2fa: true }))).toThrow('auth.totpSetupRequired');
    expect(guard.canActivate(ctx({ ...admin, needs2fa: true }, true))).toBe(true);
  });

  it('lets an ADMIN with 2FA and other roles through as before', () => {
    expect(guard.canActivate(ctx({ ...admin, needs2fa: false }))).toBe(true);
    expect(guard.canActivate(ctx({ ...admin, role: 'EDITOR' }))).toBe(true);
  });
});

describe('security alerts', () => {
  it('alerts once when an account gets locked', () => {
    const alert = jest.fn();
    const g = new LoginGuardService({ alert } as never);
    for (let i = 0; i < 5; i++) g.failure('staff-login', 'chef@mermok.de', '203.0.113.9');
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0][0]).toBe('lock:staff-login');
    expect(alert.mock.calls[0][1]).toContain('ch***@mermok.de'); // never the full address
  });
});
