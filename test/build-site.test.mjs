import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../scripts/build-site.mjs';
import siteDom from '../src/checks/site-dom.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(path.join(os.tmpdir(), 'abo-site-'));
await buildSite({ root: ROOT, out });
const manifest = JSON.parse(readFileSync(path.join(ROOT, 'catalog/skills.json'), 'utf8'));
const catalog = JSON.parse(readFileSync(path.join(out, 'data/catalog.json'), 'utf8'));

test('catalog.json has the manifest skill count and a descTokens value for bundled skills', () => {
  assert.equal(catalog.count, manifest.skills.length);
  assert.equal(catalog.skills.length, manifest.skills.length);
  const bundled = catalog.skills.filter((s) => s.path);
  assert.ok(bundled.length > 0 && bundled.every((s) => Number.isInteger(s.descTokens) && s.descTokens > 0));
  assert.ok(catalog.skills.filter((s) => !s.path).every((s) => s.descTokens === null));
});
test('build copies only browser-safe src files', () => {
  const copied = readdirSync(path.join(out, 'src'));
  assert.ok(copied.includes('tokens.mjs'));
  for (const f of copied) assert.equal(readFileSync(path.join(out, 'src', f), 'utf8').split(/\r?\n/, 1)[0].trim(), '// @browser-safe');
  assert.ok(!copied.includes('intake.mjs'));
});
const PAGES = ['index.html', 'audit.html', 'skills.html', 'learn.html', 'about.html', '404.html'];
const htmlFiles = readdirSync(out, { recursive: true }).map((f) => String(f).replace(/\\/g, '/')).filter((f) => f.endsWith('.html'));

test('every page exists and has one h1 and the CSP', () => {
  for (const f of PAGES) assert.ok(htmlFiles.includes(f), f);
  for (const f of htmlFiles) {
    const t = readFileSync(path.join(out, f), 'utf8');
    assert.equal(t.match(/<h1[ >]/g)?.length, 1, `${f} h1 count`);
    assert.match(t, /Content-Security-Policy/, f);
  }
});
test('CSP allows no external origin and no external URL is loaded by the site files', () => {
  for (const f of htmlFiles) {
    const t = readFileSync(path.join(out, f), 'utf8');
    const csp = /Content-Security-Policy" content="([^"]+)"/.exec(t)[1];
    assert.match(csp, /default-src 'self'/, f);
    assert.ok(!/https?:|unsafe/.test(csp), f);
    // Links (<a>) and the canonical URL are navigation, not loads.
    const loads = t.replace(/<a [^>]*>/g, '').replace(/<link rel="canonical"[^>]*>/g, '');
    assert.ok(!/(src|href)=["']https?:/.test(loads), f);
    assert.ok(!/<style[ >]|<[^>]+ style=|<script(?![^>]* src=)|<[^>]+ on[a-z]+=/.test(t), `${f} has inline style or script`);
  }
  for (const f of readdirSync(out).filter((n) => /\.(css|mjs|js)$/.test(n))) {
    assert.ok(!/@import|url\(\s*["']?https?:/.test(readFileSync(path.join(out, f), 'utf8')), f);
  }
});
test('site-dom check passes on the real site folder', async () => {
  assert.deepEqual(await siteDom(ROOT), []);
});
test('lessons.json lists every lesson file in order', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'abo-lessons-'));
  for (const d of ['site', 'src', 'catalog', 'learn/lessons']) mkdirSync(path.join(root, d), { recursive: true });
  writeFileSync(path.join(root, 'site/index.html'), '<html></html>');
  writeFileSync(path.join(root, 'catalog/skills.json'), readFileSync(path.join(ROOT, 'catalog/skills.json')));
  writeFileSync(path.join(root, 'learn/lessons/02-b.md'), '# Second\n');
  writeFileSync(path.join(root, 'learn/lessons/01-a.md'), '# First\n');
  const o = mkdtempSync(path.join(os.tmpdir(), 'abo-site2-'));
  await buildSite({ root, out: o });
  const l = JSON.parse(readFileSync(path.join(o, 'data/lessons.json'), 'utf8'));
  assert.deepEqual(l.map((x) => [x.id, x.title, x.order]), [['01-a', 'First', 1], ['02-b', 'Second', 2]]);
});
test('a lesson with order 0 sorts first and keeps order 0', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'abo-lessons0-'));
  for (const d of ['site', 'src', 'catalog', 'learn/lessons']) mkdirSync(path.join(root, d), { recursive: true });
  writeFileSync(path.join(root, 'site/index.html'), '<html></html>');
  writeFileSync(path.join(root, 'catalog/skills.json'), readFileSync(path.join(ROOT, 'catalog/skills.json')));
  writeFileSync(path.join(root, 'learn/lessons/01-a.md'), '---\norder: 1\ntitle: One\n---\n# One\n');
  writeFileSync(path.join(root, 'learn/lessons/00-z.md'), '---\norder: 0\ntitle: Zero\n---\n# Zero\n');
  const o = mkdtempSync(path.join(os.tmpdir(), 'abo-site3-'));
  await buildSite({ root, out: o });
  const l = JSON.parse(readFileSync(path.join(o, 'data/lessons.json'), 'utf8'));
  assert.deepEqual(l.map((x) => [x.id, x.order]), [['00-z', 0], ['01-a', 1]]);
});
