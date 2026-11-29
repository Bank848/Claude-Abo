// The pictures on the one-page site, as build-time strings made from the real data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  accuracyRows, categoryName, heroBar, lessonTrack, sizeBucket, skillCards, skillList, skillTiles,
  terminalAlt, terminalExcerpt, terminalText, waffle,
} from '../src/figures.mjs';

const json = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const sample = json('site/data/sample.json');
const calib = json('site/data/calibration.json');
const manifest = json('catalog/skills.json').skills;
const skills = manifest.map((s, i) => ({ ...s, descTokens: s.status === 'pointer' ? null : 40 + i * 5 }));
const lessons = [10, 12, 15].map((minutes, i) => ({ id: `0${i}-x`, title: `Lesson <${i}>`, order: i, minutes }));
const flat = (s) => s.replace(/\s+/g, ' ').trim();
const count = (html, re) => (html.match(re) ?? []).length;
const hostile = { ...skills[0], name: 'a-skill', summary: '"><script>alert(1)</script>', knownIssues: ['<img src=x onerror=1>'] };

test('size buckets: null is a pointer, the edges move up one size', () => {
  const edges = [[null, 0], [0, 1], [59, 1], [60, 2], [99, 2], [100, 3], [149, 3], [150, 4], [219, 4], [220, 5], [319, 5], [320, 6], [900, 6]];
  for (const [t, b] of edges) assert.equal(sizeBucket(t), b, `${t} tokens`);
});

test('one square per skill, each named with its size; linked skills are marked', () => {
  const html = skillTiles(skills);
  assert.equal(count(html, /<a class="tile /g), 76);
  const pointers = skills.filter((s) => s.status === 'pointer').length;
  assert.equal(count(html, /class="tile sz0 ptr/g), pointers);
  assert.equal(count(html, /aria-label="[^"]+, (about \d+ tokens|linked upstream, size not counted)/g), 76);
  assert.equal(count(html, /<a class="tile [^>]*\biss\b/g), skills.filter((s) => s.knownIssues?.length).length);
  for (const s of skills) assert.ok(html.includes(`href="#s-${s.name}" data-name="${s.name}"`), s.name);
  assert.equal(categoryName('meta'), 'Working with Claude');
  assert.ok(html.includes('aria-label="Working with Claude"'));
  assert.ok(!/>meta</.test(html));
});

test('a detail card for every skill, with licence, test date, issues and source', () => {
  const html = skillCards(skills);
  assert.equal(count(html, /<article class="card" id="s-/g), 76);
  assert.equal(count(html, /<dt>Tested<\/dt><dd>no date<\/dd>/g), 76);
  assert.equal(count(html, />Known issues</g), skills.filter((s) => s.knownIssues?.length).length);
  assert.equal(count(html, /<dd>unclear<\/dd>/g), skills.filter((s) => s.license.spdx === 'NOASSERTION').length);
  assert.equal(count(html, />Source in this repo<\/a>|>Upstream source<\/a>/g), 76);
  assert.ok(html.includes('<dd>Working with Claude</dd>') || !html.includes('<dd>meta</dd>'));
  assert.equal(count(skillList(skills), /<tr><th scope="row"><a href="#s-/g), 76);
});

test('manifest text is escaped, and a bad upstream makes no link', () => {
  const bad = { ...hostile, status: 'pointer', path: null, upstream: 'javascript:alert(1)', pointer: { url: 'javascript:alert(1)' }, descTokens: null };
  for (const html of [skillTiles([hostile]), skillCards([hostile]), skillList([hostile]), skillCards([bad])]) {
    assert.ok(!/<script|<img/i.test(html));
    assert.ok(!/href="javascript:/i.test(html));
  }
});

test('waffles hold exactly the counted squares', () => {
  const html = waffle([[68, ''], [8, 'p']]);
  assert.equal(count(html, /<i[ >]/g), 76);
  assert.equal(count(html, /<i class="p"><\/i>/g), 8);
});

test('the accuracy rows come from the calibration numbers', () => {
  const html = accuracyRows(calib.rows);
  assert.deepEqual([...html.matchAll(/>(\d+% (?:low|high))</g)].map((m) => m[1]), ['3% low', '6% low', '3% low']);
  assert.deepEqual([...html.matchAll(/class="acc-d d(\d+)"/g)].map((m) => m[1]), ['3', '6', '3']);
});

test('the hero bar is drawn from the sample numbers', () => {
  const html = heroBar(sample);
  assert.match(html, /<svg[^>]+aria-hidden="true"/);
  const width = (cls) => Number(new RegExp(`class="${cls}[^"]*" x="[0-9.]+" y="8" width="([0-9.]+)"`).exec(html)[1]);
  const { claudeMdTokens, skillTokens } = sample.report.totals;
  assert.ok(Math.abs(width('b-mem') / width('b-sk') - claudeMdTokens / skillTokens) < 0.001);
  assert.ok(Math.abs(width('b-cut') / width('b-mem') - sample.report.cuts[0].estTokens / claudeMdTokens) < 0.001);
});

test('lesson track: one stop per lesson, numbered from 1, old #learn/<id> anchors kept', () => {
  const html = lessonTrack(lessons);
  assert.equal(count(html, /<li class="stop m\d+" id="learn\/0\d-x" data-lesson="0\d-x">/g), 3);
  assert.deepEqual([...html.matchAll(/class="no">(\d+)</g)].map((m) => m[1]), ['1', '2', '3']);
  assert.ok(html.includes('href="learn/00-x.html"'));
  assert.ok(html.includes('Lesson &lt;0&gt;'));
});

test('the narrow-screen terminal text is the lines behind the three callouts, from the same output', () => {
  const groups = terminalExcerpt(sample.output);
  assert.deepEqual(groups.map((g) => g.length), [2, 4, 6]);
  const all = flat(sample.output.join(' '));
  for (const line of groups.flat()) assert.ok(all.includes(flat(line)), line);
  assert.match(groups[0][0], /^Estimated fixed context: ~3,155 tokens/);
  assert.equal(groups[1][0], 'What to cut first');
  assert.equal(groups[2][0], 'Safety checklist');
  const html = terminalText(sample.output);
  assert.equal(count(html, /<li[ >]/g), 3);
  assert.ok(html.includes('git-history-cleanup'));
  assert.throws(() => terminalExcerpt(['nothing here']), /sample output/);
});

test('the text alternative for the picture states the sample numbers', () => {
  const alt = terminalAlt(sample);
  for (const part of ['3,155', '2,840 to 3,471', 'not a measurement', '1,185', '1,970', 'git-history-cleanup', '122', 'blocked 1 of 1']) assert.ok(alt.includes(part), part);
});

test('no figure uses an inline style or a script', () => {
  const all = [heroBar(sample), skillTiles(skills), skillCards(skills), skillList(skills), waffle([[3, 'a']]), accuracyRows(calib.rows), lessonTrack(lessons), terminalText(sample.output)].join('');
  assert.ok(!/ style=|<style|<script| on[a-z]+=/i.test(all));
});
