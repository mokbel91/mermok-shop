#!/usr/bin/env node
/**
 * Licence check for production dependencies (CI step "Licences").
 * Fails on strong copyleft / non-commercial licences that could oblige us to publish the shop's code
 * or forbid commercial use. LGPL (sharp's libvips, used as a separate library) is allowed.
 * Usage: node scripts/check-licenses.mjs
 */
import { execFileSync } from 'node:child_process';

// \bGPL does not match inside "LGPL"
const DENY = /\b(AGPL|GPL|SSPL|BUSL|Commons-Clause|CC-BY-NC|CC-BY-ND)\b/i;
// checked by hand: "pause" is MIT (stated in its Readme; its package.json has no licence field)
const REVIEWED = new Set(['pause']);

const out = execFileSync('pnpm', ['licenses', 'list', '--prod', '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const byLicence = JSON.parse(out);
const problems = [];
for (const [licence, pkgs] of Object.entries(byLicence)) {
  for (const p of pkgs) {
    if (REVIEWED.has(p.name)) continue;
    if (licence === 'Unknown') problems.push(`${p.name}: licence unknown`);
    else if (DENY.test(licence)) problems.push(`${p.name}: ${licence}`);
  }
}
const total = Object.values(byLicence).reduce((n, p) => n + p.length, 0);
if (problems.length) {
  console.error(`Licence check failed (${problems.length} of ${total} packages):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`Licence check passed: ${total} production packages, no copyleft/non-commercial licences.`);
