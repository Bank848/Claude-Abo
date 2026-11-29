import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDone, toggleDone } from '../site/learn.mjs';
import { buildSite } from '../scripts/build-site.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const ids = readdirSync(path.join(root, 'learn/lessons')).filter((n) => n.endsWith('.md')).sort().map((n) => n.slice(0, -3));
const out = mkdtempSync(path.join(os.tmpdir(), 'abo-learn-'));
await buildSite({ root, out });
const read = (f) => readFileSync(path.join(out, f), 'utf8');

test('each lesson is a page with the whole text, one h1, its title and what it uses', () => {
  ids.forEach((id, i) => {
    const html = read(`learn/${id}.html`);
    assert.equal(html.match(/<h1[\s>]/g).length, 1, id);
    assert.match(html, /<title>[^<]+ \| Claude-Abo<\/title>/);
    assert.ok(html.includes(`<p class="crumb"><a href="../index.html#learn">Learn</a> / Lesson ${i + 1} of ${ids.length}</p>`), id);
    assert.match(html, /\d+ minutes\. Uses <code>/);
    assert.ok(html.includes(`<code>/learn ${id}</code>`));
    const h2s = readFileSync(path.join(root, 'learn/lessons', `${id}.md`), 'utf8').match(/^## /gm).length;
    assert.equal(html.match(/<h2>/g).length, h2s, id);
    assert.ok(html.includes(`data-lesson="${id}"`));
    assert.match(html, /data-nav="learn" aria-current="true"/);
    assert.equal(read(`learn/${id}.md`).length > 0, true);
  });
});
test('previous and next are right at both ends and in the middle', () => {
  const pager = (id) => [.../<nav class="pager"[^>]*>([\s\S]*?)<\/nav>/.exec(read(`learn/${id}.html`))[1].matchAll(/href="([^"]+)"[^>]*>(All lessons|Previous|Next)/g)].map((m) => `${m[2]} ${m[1]}`);
  const all = 'All lessons ../index.html#learn';
  assert.deepEqual(pager(ids[0]), [all, `Next ${ids[1]}.html`]);
  assert.deepEqual(pager(ids[2]), [`Previous ${ids[1]}.html`, all, `Next ${ids[3]}.html`]);
  assert.deepEqual(pager(ids.at(-1)), [`Previous ${ids.at(-2)}.html`, all]);
});
test('mark as done toggles, and works when storage is missing or broken', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  assert.equal(toggleDone(storage, 'a'), true);
  assert.deepEqual([...readDone(storage)], ['a']);
  assert.equal(toggleDone(storage, 'a'), false);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.deepEqual([...readDone(broken)], []);
  assert.deepEqual([...readDone(undefined)], []);
  assert.equal(toggleDone(broken, 'a'), true);
  data.set('abo-learn-done', '{"not":"a list"}');
  assert.deepEqual([...readDone(storage)], []);
});
