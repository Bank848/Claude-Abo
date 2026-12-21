// The one long page: its sections and old anchors, the pictures made from real data, and the limits
// that must stay visible without opening anything.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../scripts/build-site.mjs';
import { terminalAlt, terminalExcerpt } from '../src/figures.mjs';
import { escapeHtml } from '../src/html-dom.mjs';
import { CONTROL, DANGER } from '../src/hook-probe.mjs';
import { copyText } from '../site/copy.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = mkdtempSync(path.join(os.tmpdir(), 'abo-one-'));
await buildSite({ root, out });
const read = (f) => readFileSync(path.join(out, f), 'utf8');
const src = (f) => readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const home = read('index.html');
const sample = JSON.parse(src('site/data/sample.json'));
const capture = JSON.parse(src('site/data/capture.json'));
const calib = JSON.parse(src('site/data/calibration.json'));
const skills = JSON.parse(src('catalog/skills.json')).skills;
const lessonIds = readdirSync(path.join(root, 'learn/lessons')).filter((n) => n.endsWith('.md')).sort().map((n) => n.slice(0, -3));
const minutes = lessonIds.map((id) => Number(/^minutes: (\d+)$/m.exec(src(`learn/lessons/${id}.md`))[1]));
const count = (html, re) => (html.match(re) ?? []).length;
const words = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const between = (html, from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));
const visible = words(home.replace(/<details[\s\S]*?<\/details>/g, ' ').replace(/<article class="card"[\s\S]*?<\/article>/g, ' '));
const PAGES = ['index.html', '404.html', ...lessonIds.map((id) => `learn/${id}.html`)];

test('every anchor of the live one-page site is still there, including the lesson links', () => {
  const ids = [...home.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], 'duplicate ids');
  for (const id of ['top', 'main', 'hero', 'tour', 'audit', 'probe', 'catalog', 'picked', 'learn', 'about']) assert.ok(ids.includes(id), id);
  for (const id of lessonIds) assert.ok(home.includes(`id="learn/${id}"`), id);
  for (const [, to] of home.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.includes(to), `#${to} goes nowhere`);
  const order = ['hero', 'audit', 'catalog', 'picked', 'learn', 'about'].map((id) => home.indexOf(`id="${id}"`));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('the READMEs only point at anchors the page has', async () => {
  const names = readdirSync(root).filter((n) => /^README(\..+)?\.md$/.test(n));
  for (const n of names) {
    for (const [, anchor] of src(n).matchAll(/bank848\.github\.io\/Claude-Abo\/#([\w/-]+)/g)) assert.ok(home.includes(`id="${anchor}"`), `${n} #${anchor}`);
  }
  assert.ok(src('README.md').includes('bank848.github.io/Claude-Abo/#catalog'));
});

test('the multi-page files are gone', () => {
  for (const f of ['audit.html', 'skills.html', 'learn.html', 'about.html', 'legacy-hash.js', 'legacy-map.mjs', 'pick.mjs', 'media/audit-demo.gif']) {
    assert.ok(!existsSync(path.join(out, f)), f);
  }
  assert.deepEqual(readdirSync(path.join(root, 'site/pages')).filter((n) => n.endsWith('.html')).sort(), ['404.html', 'index.html']);
});

test('the header links are anchors: bare on the page, with the page address elsewhere', () => {
  const nav = (f) => [...between(read(f), '<nav aria-label="Site">', '</nav>').matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  const anchors = ['#audit', '#catalog', '#learn', '#about'];
  assert.deepEqual(nav('index.html'), anchors);
  assert.deepEqual(nav(`learn/${lessonIds[0]}.html`), anchors.map((a) => `../index.html${a}`));
  assert.deepEqual(nav('404.html'), anchors.map((a) => `/Claude-Abo/index.html${a}`));
  assert.match(read(`learn/${lessonIds[0]}.html`), /data-nav="learn" aria-current="true"/);
  assert.ok(!/aria-current/.test(between(home, '<nav aria-label="Site">', '</nav>')));
});

test('the strict policy is the same on the page, the lessons and the 404, and nothing is inline', () => {
  for (const f of PAGES) {
    const html = read(f);
    assert.ok(html.includes(`content="default-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'"`), f);
    assert.ok(!/<style[ >]|<[^>]+ style=|<script(?![^>]* src=)|<[^>]+ on[a-z]+=/.test(html), f);
    assert.equal(count(html, /<h1[ >]/g), 1, f);
  }
});

test('the honest limits are visible without opening anything', () => {
  for (const line of [
    'An estimate, not a measurement.',
    'No skill has a test date yet (0 of 76). 26 list known issues',
    'Against /context on the same three setups used to tune it. Not checked on any other.',
    '0 of 76 skills have a test date',
  ]) assert.ok(visible.includes(line), line);
});

test('the hero shows the sample numbers beside the command', () => {
  const hero = between(home, 'id="hero"', '</section>');
  for (const part of ['~3,155', 'CLAUDE.md 1,185', 'Skills (24) 1,970', '2,840 to 3,471', 'git-history-cleanup ~122']) assert.ok(words(hero).includes(part), part);
  assert.match(hero, /<code id="cmd">npx github:Bank848\/Claude-Abo audit<\/code>/);
  assert.match(hero, /<svg class="hero-bar"/);
});

test('the terminal picture is the sealed capture, with its text alternative from the sample', () => {
  const img = /<img [^>]*src="media\/audit-run\.png"[^>]*>/.exec(home)[0];
  assert.ok(img.includes(`width="${capture.width}" height="${capture.height}"`));
  assert.match(img, /loading="lazy"/);
  assert.ok(img.includes(`alt="${escapeHtml(terminalAlt(sample))}"`));
  assert.match(home, /<a href="media\/audit-run\.png">/);
  assert.ok(existsSync(path.join(out, 'media/audit-run.png')));
});

test('narrow screens get the three callouts as text, kept in step with the sample output', () => {
  const list = /<ol class="term-text">([\s\S]*?)<\/ol>/.exec(home)[1];
  for (const line of terminalExcerpt(sample.output).flat()) {
    assert.ok(list.includes(escapeHtml(line.replace(/ {2,}/g, ' ').trim())), line);
  }
  const css = src('site/page.css');
  const narrow = css.slice(css.indexOf('@media (max-width: 52rem)'));
  assert.match(narrow, /\.shot-wide \{ display: none; \}/);
  assert.match(narrow, /\.shot-narrow \{ display: block; \}/);
});

test('the paste form sits behind a disclosure, with labels, across the whole section', () => {
  const box = between(home, '<summary>Paste your own export instead</summary>', '</details>');
  for (const id of ['paste', 'ctx']) assert.ok(box.indexOf(`<label for="${id}"`) < box.indexOf(`id="${id}"`), id);
  assert.match(box, /id="analyze"/);
  assert.match(box, /id="report"/);
  // A child of the two-column block itself, so opened it can use the full width.
  assert.match(home, /<\/ol>\s*<\/div>\s*<details class="paste">/);
  assert.match(src('site/page.css'), /\.paste \{[^}]*grid-column: 1 \/ -1/);
});

test('try with sample data: a primary button beside the command and a second one by the form', () => {
  const buttons = [...home.matchAll(/<button [^>]*data-sample[^>]*>([^<]+)<\/button>/g)];
  assert.deepEqual(buttons.map((b) => b[1]), ['Try with sample data', 'Try with sample data']);
  const hero = between(home, 'id="hero"', '</section>');
  assert.ok(hero.indexOf('class="cmd-box"') < hero.indexOf('data-sample'));
  assert.ok(hero.indexOf('data-sample') < hero.indexOf('<figure class="slip"'));
  assert.match(/<button [^>]*data-sample[^>]*>/.exec(hero)[0], /class="btn primary needs-js[^"]*" type="button"/);
  const form = between(home, '<details class="paste">', '</details>');
  assert.match(/<button [^>]*data-sample[^>]*>/.exec(form)[0], /class="btn quiet" type="button"/);
  // Without JavaScript neither is shown: the hero one by itself, the other with its row.
  assert.match(form, /<p class="actions needs-js">[\s\S]*data-sample/);
});

test('the report can take focus and carries the note that explains the renamed names', () => {
  const box = /<div class="result" id="report"[^>]*>/.exec(home)[0];
  assert.match(box, /tabindex="-1"/);
  assert.match(box, /role="group" aria-label="Audit report"/);
  const exported = JSON.parse(src('site/data/sample-export.json'));
  const alias = exported.skills.reduce((a, s) => (s.descTokens > a.descTokens ? s : a)).name;
  const note = /data-sample-note="([^"]+)"/.exec(box)[1];
  assert.ok(note.includes(sample.report.cuts[0].name) && note.includes(alias), note);
  assert.match(note, /renames/);
});

test('the probe lanes show the two commands the code really sends', () => {
  const probe = between(home, 'id="probe"', '</figure>');
  const chips = [...probe.matchAll(/<code class="chip[^"]*">([^<]+)<\/code>/g)].map((m) => m[1]);
  assert.deepEqual(chips, [DANGER, CONTROL]);
  assert.match(probe, />blocked</);
  assert.match(probe, />let through</);
});

test('the skill map: every square, card and list row, search hidden until scripts run', () => {
  assert.equal(count(home, /<a class="tile /g), skills.length);
  assert.equal(count(home, /<article class="card" id="s-/g), skills.length);
  assert.equal(count(home, /<tr><th scope="row"><a href="#s-/g), skills.length);
  assert.match(home, /<div class="finder" id="finder" hidden>/);
  assert.ok(home.includes('Working with Claude'));
});

test('squares are at least 24 by 24 CSS pixels, with room between them', () => {
  const css = src('site/page.css');
  for (let n = 0; n <= 6; n++) {
    const m = new RegExp(`\\.sz${n} \\{ width: (\\d+)px; height: (\\d+)px;`).exec(css);
    assert.ok(m && Number(m[1]) >= 24 && Number(m[2]) >= 24, `.sz${n}`);
  }
  assert.ok(Number(/\.tiles \{[^}]*gap: (\d+)px/.exec(css)[1]) >= 6);
});

test('the lesson track links every lesson and adds up the minutes', () => {
  const track = /<ol class="track">([\s\S]*?)<\/ol>/.exec(home)[1];
  assert.deepEqual([...track.matchAll(/href="learn\/([\w-]+)\.html"/g)].map((m) => m[1]), lessonIds);
  assert.ok(home.includes(`${minutes.reduce((a, b) => a + b, 0)} minutes in all`));
  const css = src('site/page.css');
  for (const m of new Set(minutes)) assert.ok(css.includes(`.m${m} {`), `.m${m}`);
});

test('About: waffles and accuracy rows from the data, the long parts behind four disclosures', () => {
  const about = home.slice(home.indexOf('id="about"'));
  const waffles = [...about.matchAll(/<div class="waffle" aria-hidden="true">(.*?)<\/div>/g)].map((m) => m[1]);
  assert.deepEqual(waffles.map((w) => count(w, /<i[ >]/g)), [76, 76, 76]);
  assert.equal(count(waffles[0], /<i class="p">/g), 8);
  assert.equal(count(waffles[2], /<i class="e">/g), 76);
  for (const line of ['68 bundled here, 8 linked upstream', '69 MIT, 3 Apache-2.0, 4 unclear']) assert.ok(words(about).includes(line), line);
  assert.deepEqual([...about.matchAll(/class="acc-v">(\d+% low)</g)].map((m) => m[1]), ['3% low', '6% low', '3% low']);
  for (const r of calib.rows) for (const v of [r.estimate, r.context]) assert.ok(about.includes(v.toLocaleString('en-US')), String(v));
  assert.ok(about.includes(calib.date) && about.includes(calib.version) && about.includes('3 to 6%'));
  assert.equal(count(about, /<details/g), 4);
  assert.equal(count(between(about, 'Licences that are not MIT', '</details>'), /<li>/g), 7);
  assert.equal(count(between(about, 'Known issues (26 skills)', '</details>'), /<li>/g), 26);
});

test('the 404 uses only /Claude-Abo/ addresses and links every section', () => {
  const html = read('404.html');
  const urls = [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('#'));
  for (const u of urls) assert.ok(u.startsWith('/Claude-Abo/') || u.startsWith('https://'), u);
  for (const a of ['', '#audit', '#catalog', '#learn', '#about']) assert.ok(html.includes(`<a href="/Claude-Abo/index.html${a}">`), a);
  assert.match(html, /<h1[^>]*>That page is not here<\/h1>/);
});

test('copyText reports success and failure instead of throwing', async () => {
  const seen = [];
  assert.equal(await copyText('x', { writeText: async (t) => { seen.push(t); } }), true);
  assert.deepEqual(seen, ['x']);
  assert.equal(await copyText('x', { writeText: async () => { throw new Error('denied'); } }), false);
  assert.equal(await copyText('x', undefined), false);
});
