import { registerDecorator, type ValidationOptions } from 'class-validator';

export const PASSWORD_MIN_LENGTH = 10;

/**
 * Frequently used / leaked passwords (lower-case). Not exhaustive – a breach-database check
 * (e.g. HIBP range API) would need an outbound request and is not done here.
 */
const COMMON = new Set([
  '123456', '1234567', '12345678', '123456789', '1234567890', '12345678910', '0123456789', '987654321',
  '111111', '1111111111', '000000', '0000000000', '123123', '123123123', '112233', '121212', '654321',
  'password', 'password1', 'password12', 'password123', 'passwort', 'passwort1', 'passwort123', 'kennwort',
  'kennwort1', 'qwerty', 'qwertz', 'qwertyuiop', 'qwertzuiop', 'qwerty123', 'qwertz123', 'asdfghjkl', 'asdf1234',
  'yxcvbnm', 'zxcvbnm', '1q2w3e4r', '1q2w3e4r5t', 'abc123', 'abcd1234', 'abcdefgh', 'abcdefghij', 'aa123456',
  'iloveyou', 'ichliebedich', 'letmein', 'welcome', 'welcome1', 'willkommen', 'willkommen1', 'admin', 'admin123',
  'administrator', 'login', 'master', 'dragon', 'monkey', 'football', 'fussball', 'baseball', 'sunshine',
  'princess', 'shadow', 'superman', 'batman', 'starwars', 'pokemon', 'hallo', 'hallo123', 'hallo1234',
  'schalke04', 'borussia', 'bayern', 'mermok', 'mermok123', 'mermok2026', 'kupfer', 'kupfer123', 'test1234',
  'testtest', 'changeme', 'secret', 'geheim', 'geheim123', 'summer2026', 'sommer2026', 'winter2026', 'egypt123',
  'cairo123', 'misr1234', 'ahmed123', 'mohamed123', 'mohamed1234',
]);

/** Returns an i18n error key, or null when the password is acceptable. */
export function passwordProblem(password: string, email?: string): string | null {
  const p = password ?? '';
  if (p.length < PASSWORD_MIN_LENGTH) return 'errors.passwordTooShort';
  const lower = p.toLowerCase();
  if (COMMON.has(lower) || COMMON.has(lower.replace(/[^a-z0-9]/g, ''))) return 'errors.passwordCommon';
  if (/^(.)\1+$/.test(p) || /^\d+$/.test(p)) return 'errors.passwordCommon';
  const local = email?.split('@')[0]?.toLowerCase();
  if (local && local.length >= 4 && lower.includes(local)) return 'errors.passwordContainsEmail';
  return null;
}

/** class-validator decorator for new passwords (registration, reset, account change). */
export function IsAcceptablePassword(options?: ValidationOptions) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'isAcceptablePassword',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate: (value: unknown, args) => {
          const email = (args?.object as { email?: string } | undefined)?.email;
          return typeof value === 'string' && passwordProblem(value, email) === null;
        },
        defaultMessage: (args) => {
          const email = (args?.object as { email?: string } | undefined)?.email;
          return passwordProblem(String(args?.value ?? ''), email) ?? 'errors.passwordCommon';
        },
      },
    });
}
