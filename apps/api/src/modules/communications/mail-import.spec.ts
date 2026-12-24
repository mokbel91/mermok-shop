// mailparser pulls in ESM-only HTML helpers that Jest's CommonJS runtime cannot load; these helpers don't need it
jest.mock('mailparser', () => ({ simpleParser: jest.fn() }));
jest.mock('imapflow', () => ({ ImapFlow: jest.fn() }));

import { stripQuoted } from './mail-import.service';
import { addressOf } from '../notifications/notifications.service';

describe('customer communication helpers', () => {
  it('extracts the bare address from a From header', () => {
    expect(addressOf('Mermok <Vertrieb@Mermok.de>')).toBe('vertrieb@mermok.de');
    expect(addressOf(' kunde@example.com ')).toBe('kunde@example.com');
  });

  it('keeps only the new part of a reply', () => {
    const de =
      'Ja, gerne.\n\nAm 08.12.2026 um 10:00 schrieb Mermok <vertrieb@mermok.de>:\n> Rückfrage …';
    expect(stripQuoted(de)).toBe('Ja, gerne.');
    const en = 'Thanks!\r\nOn Mon, 7 Dec 2026, Mermok wrote:\r\n> old';
    expect(stripQuoted(en)).toBe('Thanks!');
    const outlook = 'Passt.\n\nVon: Mermok <vertrieb@mermok.de>\nGesendet: Montag';
    expect(stripQuoted(outlook)).toBe('Passt.');
  });
});
