import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../scripts/build-site.mjs';
import { parseCalibration } from '../scripts/calibration-table.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const method = readFileSync(path.join(root, 'docs/audit-method.md'), 'utf8');
const out = mkdtempSync(path.join(os.tmpdir(), 'abo-about-'));
await buildSite({ root, out });
const read = (f) => readFileSync(path.join(out, f), 'utf8');

test('the calibration table is read from docs/audit-method.md', () => {
  const c = parseCalibration(method);
  assert.equal(c.date, '2026-11-29');
  assert.equal(c.version, '2.1.303');
  assert.deepEqual(c.rows.map((r) => r.diff), ['+4%', '+6%', '+3%']);
  assert.deepEqual(c.rows[0], { setup: 'Small, synthetic, 10 skills', estimate: '1,561', context: '1,616', diff: '+4%' });
  assert.throws(() => parseCalibration('# nothing here'), /calibration/);
});
test('About shows the table at #method and says the setups also chose the constants', () => {
  const about = read('about.html');
  const section = about.slice(about.indexOf('id="method"'));
  for (const r of parseCalibration(method).rows) for (const v of Object.values(r)) assert.ok(section.includes(v), v);
  assert.match(section, /3 to 6%/);
  assert.match(section, /same setups the constants were chosen from/);
  assert.match(about, /href="https:\/\/github\.com\/Bank848\/Claude-Abo"/);
});
test('404 uses only /Claude-Abo/ URLs and links every page', () => {
  const html = read('404.html');
  const urls = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('#'));
  for (const u of urls) assert.ok(u.startsWith('/Claude-Abo/') || u.startsWith('https://'), u);
  for (const p of ['index', 'audit', 'skills', 'learn', 'about']) assert.ok(html.includes(`<a href="/Claude-Abo/${p}.html">`), p);
  assert.match(html, /<h1[^>]*>That page is not here<\/h1>/);
});
test('the lesson count is lowercase in the middle of a sentence', () => {
  assert.match(read('about.html'), /an audit and (six|\d+) lessons\./);
});
