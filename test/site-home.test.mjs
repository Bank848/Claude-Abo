import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../scripts/build-site.mjs';
import { copyText } from '../site/copy.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(path.join(os.tmpdir(), 'abo-home-'));
await buildSite({ root, out });
const html = readFileSync(path.join(out, 'index.html'), 'utf8');

test('the headline says what the tool does, and the command comes before any section', () => {
  assert.match(html, /<h1 id="hero-h">See what your Claude Code setup costs before you type anything\.<\/h1>/);
  const cmd = html.indexOf('<code id="cmd">npx github:Bank848/Claude-Abo audit</code>');
  assert.ok(cmd > 0 && cmd < html.indexOf('<h2'));
});
test('both buttons and the labelled sample slip are there', () => {
  assert.match(html, /<a class="btn primary" href="audit\.html#sample">Try it with sample data<\/a>/);
  assert.match(html, /<a class="btn" href="skills\.html">Browse the 76 skills<\/a>/);
  assert.match(html, /class="slip"[\s\S]*?Sample report, synthetic setup/);
  assert.match(html, /three setups used to tune it\. It has not been checked on any other setup\./);
});
test('old anchors still point somewhere without JavaScript', () => {
  for (const id of ['audit', 'catalog', 'learn', 'about']) assert.match(html, new RegExp(`<(li|section)[^>]* id="${id}"`), id);
});
test('copyText reports success and failure instead of throwing', async () => {
  const seen = [];
  assert.equal(await copyText('x', { writeText: async (t) => { seen.push(t); } }), true);
  assert.deepEqual(seen, ['x']);
  assert.equal(await copyText('x', { writeText: async () => { throw new Error('denied'); } }), false);
  assert.equal(await copyText('x', undefined), false);
});
