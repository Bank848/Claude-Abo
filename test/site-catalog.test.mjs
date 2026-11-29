import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterSkills, legendFacts, legendLines, noteLabels, pointerUrl, renderDetail, renderRows, sortSkills, upstreamUrl } from '../site/catalog.mjs';
import { htmlDocument, toHTML } from '../src/html-dom.mjs';
import { buildSite } from '../scripts/build-site.mjs';

const S = [
  { name: 'Alpha-Search', summary: 'Finds things on the web', category: 'research', status: 'experimental', license: { spdx: 'MIT' }, descTokens: 40 },
  { name: 'beta-design', summary: 'Makes banners', category: 'design', status: 'workflow-specific', license: { spdx: 'MIT' }, descTokens: 90 },
  { name: 'gamma-ptr', summary: 'Pointer to a web tool', category: 'research', status: 'pointer', license: { spdx: 'NOASSERTION' }, descTokens: null, upstream: 'o/r', pointer: { url: 'https://github.com/o/r/tree/abc/x' } },
];
const names = (a) => a.map((s) => s.name);

test('text search covers name and summary, case-insensitive', () => {
  assert.deepEqual(names(filterSkills(S, { q: 'ALPHA' })), ['Alpha-Search']);
  assert.deepEqual(names(filterSkills(S, { q: 'banners' })), ['beta-design']);
  assert.deepEqual(names(filterSkills(S, { q: 'web' })), ['Alpha-Search', 'gamma-ptr']);
});
test('category, status and licence filters', () => {
  assert.deepEqual(names(filterSkills(S, { category: 'design' })), ['beta-design']);
  assert.deepEqual(names(filterSkills(S, { status: 'pointer' })), ['gamma-ptr']);
  assert.deepEqual(names(filterSkills(S, { license: 'NOASSERTION' })), ['gamma-ptr']);
});
test('bundled hides pointers; default shows both', () => {
  assert.equal(filterSkills(S, {}).length, 3);
  assert.deepEqual(names(filterSkills(S, { bundled: true })), ['Alpha-Search', 'beta-design']);
});
test('filters combine', () => {
  assert.deepEqual(names(filterSkills(S, { q: 'web', category: 'research', bundled: true })), ['Alpha-Search']);
  assert.deepEqual(filterSkills(S, { q: 'web', category: 'design' }), []);
});
test('sort by name and by descTokens (largest first, null last)', () => {
  assert.deepEqual(names(sortSkills(S, 'name')), ['Alpha-Search', 'beta-design', 'gamma-ptr']);
  assert.deepEqual(names(sortSkills(S, 'descTokens')), ['beta-design', 'Alpha-Search', 'gamma-ptr']);
  assert.deepEqual(names(S), ['Alpha-Search', 'beta-design', 'gamma-ptr']);
});
test('links come only from a valid owner/repo and a pointer under it', () => {
  assert.equal(upstreamUrl(S[2]), 'https://github.com/o/r');
  assert.equal(pointerUrl(S[2]), 'https://github.com/o/r/tree/abc/x');
  assert.equal(upstreamUrl({ upstream: 'javascript:alert(1)' }), null);
  assert.equal(upstreamUrl({ upstream: 'a/b/../../c' }), null);
  assert.equal(pointerUrl({ upstream: 'o/r', pointer: { url: 'https://evil.example/o/r/x' } }), null);
  assert.equal(pointerUrl({ upstream: 'o/r', pointer: { url: 'https://github.com/o/rx/y' } }), null);
});

const manifest = JSON.parse(readFileSync(new URL('../catalog/skills.json', import.meta.url), 'utf8')).skills;

test('legend facts match the real manifest', () => {
  assert.deepEqual(legendFacts(manifest), { total: 76, tested: 0, experimental: 63, issues: 26, bundled: 68, pointers: 8 });
});
test('the legend says what is true, also once something has been tested', () => {
  const [first, second] = legendLines(legendFacts(manifest));
  assert.equal(first, 'Read this once: no skill has a test date yet (0 of 76). 63 are marked experimental, so the table only labels the other 13.');
  assert.equal(second, '26 skills have known issues. Open a row to read them before you copy the skill.');
  assert.match(legendLines({ total: 76, tested: 2, experimental: 63, issues: 26 })[0], /^Read this once: 2 of 76 skills have a test date\./);
});
test('experimental is unlabelled; links, workflow-specific and known issues are labelled', () => {
  const text = (s) => noteLabels(s).map((n) => n.text);
  assert.deepEqual(text({ status: 'experimental', knownIssues: [] }), []);
  assert.deepEqual(text({ status: 'workflow-specific', knownIssues: ['a'] }), ['workflow-specific', '1 known issue']);
  assert.deepEqual(text({ status: 'pointer', knownIssues: ['a', 'b'] }), ['link only', '2 known issues']);
});
test('a link-only note is an anchor only when the URL validates', () => {
  const ptr = { name: 'p', status: 'pointer', upstream: 'o/r', pointer: { url: 'https://github.com/o/r/tree/abc/x' } };
  const rows = (s) => toHTML(...renderRows(htmlDocument, [s]));
  assert.match(rows(ptr), /<a [^>]*href="https:\/\/github\.com\/o\/r\/tree\/abc\/x"[^>]*>link only<\/a>/);
  const bad = rows({ ...ptr, name: '<b>', upstream: 'javascript:alert(1)', pointer: { url: 'javascript:alert(1)' } });
  assert.ok(!bad.includes('<a ') && !bad.includes('javascript:') && bad.includes('&lt;b&gt;'));
  assert.match(toHTML(renderDetail(htmlDocument, ptr)), /Tested<\/dt><dd>not yet</);
});

const out = mkdtempSync(path.join(os.tmpdir(), 'abo-skills-'));
await buildSite({ root: fileURLToPath(new URL('..', import.meta.url)), out });
const page = readFileSync(path.join(out, 'skills.html'), 'utf8');

test('the built page has every skill in the table before any script runs, and no Tested column', () => {
  const tbody = /<tbody id="cat-body">([\s\S]*?)<\/tbody>/.exec(page)[1];
  assert.equal(tbody.match(/<tr\b/g).length, 76);
  const head = /<thead>[\s\S]*?<\/thead>/.exec(page)[0];
  assert.deepEqual([...head.matchAll(/<th\b[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]), ['Skill', 'What it does', 'Category', 'Licence', 'Notes', 'Tokens']);
  assert.match(page, /Showing 76 of 76 skills/);
  assert.match(page, /no skill has a test date yet \(0 of 76\)/);
  assert.equal(/<ol class="pick" id="pick-list"[^>]*>([\s\S]*?)<\/ol>/.exec(page)[1].match(/<li\b/g).length, 5);
  assert.match(page, /<h1>Skills \(76\)<\/h1>/);
  assert.match(page, /<option value="engineering">engineering<\/option>/);
});
