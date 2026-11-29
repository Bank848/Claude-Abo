import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { legendFacts, pointerUrl, scoreSkills, upstreamUrl } from '../site/catalog.mjs';

const S = [
  { name: 'Alpha-Search', summary: 'Finds things on the web', category: 'research', status: 'experimental', license: { spdx: 'MIT' }, descTokens: 40 },
  { name: 'beta-design', summary: 'Makes banners', category: 'design', status: 'workflow-specific', license: { spdx: 'MIT' }, descTokens: 90 },
  { name: 'gamma-ptr', summary: 'Pointer to a web tool', category: 'research', status: 'pointer', license: { spdx: 'NOASSERTION' }, descTokens: null, upstream: 'o/r', pointer: { url: 'https://github.com/o/r/tree/abc/x' } },
];
test('links come only from a valid owner/repo and a pointer under it', () => {
  assert.equal(upstreamUrl(S[2]), 'https://github.com/o/r');
  assert.equal(pointerUrl(S[2]), 'https://github.com/o/r/tree/abc/x');
  assert.equal(upstreamUrl({ upstream: 'javascript:alert(1)' }), null);
  assert.equal(upstreamUrl({ upstream: 'a/b/../../c' }), null);
  assert.equal(pointerUrl({ upstream: 'o/r', pointer: { url: 'https://evil.example/o/r/x' } }), null);
  assert.equal(pointerUrl({ upstream: 'o/r', pointer: { url: 'https://github.com/o/rx/y' } }), null);
});

const english = [
  { name: 'english-writing-anti-ai-tell', summary: 'Checklist that keeps English drafts from reading as AI-written.' },
  { name: 'markitdown', summary: 'Converts PDFs and slides into clean Markdown.' },
  { name: 'dependency-audit', summary: 'Checks project dependencies for known CVEs.' },
];

test('search puts the best word overlap first and keeps every match', () => {
  assert.equal(scoreSkills('make my english draft stop reading as ai-written', english)[0].name, 'english-writing-anti-ai-tell');
  assert.equal(scoreSkills('convert a pdf to markdown', english)[0].name, 'markitdown');
  const many = Array.from({ length: 9 }, (_, i) => ({ name: `review-${i}`, summary: 'Review' }));
  assert.equal(scoreSkills('review', many).length, 9);
});
test('search returns nothing for empty or unrelated input', () => {
  assert.deepEqual(scoreSkills('', english), []);
  assert.deepEqual(scoreSkills('zzz qqq', english), []);
  assert.deepEqual(scoreSkills('anything', undefined), []);
});

const manifest = JSON.parse(readFileSync(new URL('../catalog/skills.json', import.meta.url), 'utf8')).skills;

test('the facts under the map match the real manifest', () => {
  assert.deepEqual(legendFacts(manifest), { total: 76, tested: 0, issues: 26, bundled: 68, pointers: 8 });
});
test('the page code builds elements; it never writes HTML strings', () => {
  for (const f of ['catalog.mjs', 'probe.mjs', 'nav.mjs', 'audit.mjs']) {
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(readFileSync(new URL(`../site/${f}`, import.meta.url), 'utf8')), f);
  }
});
