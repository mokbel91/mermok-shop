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
