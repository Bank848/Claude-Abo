import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const readmes = readdirSync(root).filter((n) => /^README(\.[\w-]+)?\.md$/.test(n));
const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');

test('README links point at the new pages, not at old one-page anchors', () => {
  assert.equal(readmes.length, 10);
  for (const f of readmes) {
    const text = readFileSync(new URL(f, root), 'utf8');
    assert.ok(!/bank848\.github\.io\/Claude-Abo\/#/.test(text), f);
    assert.ok(text.includes('https://bank848.github.io/Claude-Abo/skills.html'), f);
  }
});
test('every in-page README link has a heading to land on', () => {
  for (const f of readmes) {
    const text = readFileSync(new URL(f, root), 'utf8');
    const headings = new Set([...text.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slug(m[1])));
    for (const [, anchor] of text.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(headings.has(decodeURIComponent(anchor)), `${f}: #${anchor}`);
  }
});
