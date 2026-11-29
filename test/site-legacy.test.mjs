import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { legacyTarget } from '../site/legacy-map.mjs';
import { buildSite } from '../scripts/build-site.mjs';

const IDS = ['00-how-skills-get-picked', '01-memory'];

test('every old one-page anchor maps to its page', () => {
  const rows = [
    ['#audit', 'audit.html'], ['#catalog', 'skills.html'], ['#learn', 'learn.html'], ['#about', 'about.html'],
    ['#learn/01-memory', 'learn/01-memory.html'], ['#learn/00-how-skills-get-picked', 'learn/00-how-skills-get-picked.html'],
  ];
  for (const [hash, to] of rows) assert.equal(legacyTarget(hash, IDS), to, hash);
});
test('Home anchors, bad or unknown lesson ids and an empty hash stay on Home', () => {
  for (const hash of ['', '#', '#tour', '#hero', '#top', '#main', '#learn/../x', '#learn/nope', '#learn/01-memory/x', '#constructor', '#__proto__', undefined]) {
    assert.equal(legacyTarget(hash, IDS), null, String(hash));
  }
});

const root = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(path.join(os.tmpdir(), 'abo-legacy-'));
await buildSite({ root, out });

test('the built classic script is small, knows every lesson and replaces the URL once', () => {
  const src = readFileSync(path.join(out, 'legacy-hash.js'), 'utf8');
  assert.ok(Buffer.byteLength(src) < 1024, `${Buffer.byteLength(src)} bytes`);
  const run = (hash) => {
    const calls = [];
    vm.runInNewContext(src, { location: { hash, replace: (u) => calls.push(u) } });
    return calls;
  };
  assert.deepEqual(run('#catalog'), ['skills.html']);
  assert.deepEqual(run(''), []);
  for (const f of readdirSync(path.join(root, 'learn/lessons')).filter((n) => n.endsWith('.md'))) {
    const id = f.replace(/\.md$/, '');
    assert.deepEqual(run(`#learn/${id}`), [`learn/${id}.html`]);
  }
});
test('only Home loads it, as a blocking classic script before the title', () => {
  const home = readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(home, /<script src="legacy-hash\.js"><\/script>\s*<title>/);
  for (const f of ['audit.html', 'skills.html', 'learn.html', 'about.html', '404.html']) {
    assert.ok(!readFileSync(path.join(out, f), 'utf8').includes('legacy-hash'), f);
  }
});
