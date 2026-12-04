#!/usr/bin/env node
// Fails when a translation key exists in one locale but not in the others
// (web messages, admin locales, API i18n files).
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const LOCALES = ['de', 'en', 'ar'];
const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

function flatten(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' && !Array.isArray(v) ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

/** groups: name -> { locale -> file path } */
const groups = {};
const add = (name, locale, path) => {
  if (!existsSync(path)) return;
  (groups[name] ??= {})[locale] = path;
};

for (const l of LOCALES) {
  const dir = join(root, 'apps/web/messages', l);
  if (existsSync(dir)) for (const f of readdirSync(dir)) add(`web/${f}`, l, join(dir, f));
}
for (const l of LOCALES) {
  const dir = join(root, 'apps/admin/public/locales', l);
  if (existsSync(dir)) for (const f of readdirSync(dir)) add(`admin/${f}`, l, join(dir, f));
}
for (const l of LOCALES) {
  const dir = join(root, 'apps/api/src/i18n', l);
  if (existsSync(dir)) for (const f of readdirSync(dir)) add(`api/${f}`, l, join(dir, f));
}

let failed = false;
for (const [name, files] of Object.entries(groups)) {
  const keys = Object.fromEntries(
    Object.entries(files).map(([l, p]) => [l, new Set(flatten(JSON.parse(readFileSync(p, 'utf8'))))]),
  );
  const all = new Set(Object.values(keys).flatMap((s) => [...s]));
  for (const l of LOCALES) {
    if (!keys[l]) {
      console.error(`✗ ${name}: missing file for locale "${l}"`);
      failed = true;
      continue;
    }
    const missing = [...all].filter((k) => !keys[l].has(k));
    if (missing.length) {
      failed = true;
      console.error(`✗ ${name} [${l}] missing ${missing.length} key(s):\n  ${missing.join('\n  ')}`);
    }
  }
}
if (failed) process.exit(1);
console.log(`✓ i18n keys consistent across ${Object.keys(groups).length} group(s)`);
