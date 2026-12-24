// Jest (CommonJS) cannot load mailparser's ESM-only HTML helpers; the e2e suite does not import mail.
export async function simpleParser(): Promise<never> {
  throw new Error('mailparser is stubbed in the e2e tests');
}
