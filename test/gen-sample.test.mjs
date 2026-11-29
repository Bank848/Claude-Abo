// One source for every number and line the page shows about the demo setup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { genSample, genSampleExport, outputHash } from '../scripts/gen-sample.mjs';
import { analyze } from '../src/audit-core.mjs';
import { loadManifest } from '../src/manifest.mjs';
import { parsePasted } from '../src/parse-pasted.mjs';

const text = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const committed = text('site/data/sample.json');
const sample = JSON.parse(committed);
const demo = text('assets/demo/make-demo-home.mjs');
const topics = [...demo.slice(demo.indexOf('const topics'), demo.indexOf('topics.forEach')).matchAll(/'([^']+)'/g)].map((m) => m[1].replace(/ /g, '-'));

test('the committed sample is exactly what audit --probe-hooks prints on the synthetic setup', async () => {
  assert.equal(committed, await genSample());
});
test('it holds only synthetic skill names and no user path', () => {
  assert.equal(topics.length, 24);
  assert.equal(sample.report.totals.skills, 24);
  for (const c of sample.report.cuts) assert.ok(topics.includes(c.name), c.name);
  // Decoded strings, so JSON's own escaping of quotes does not count as a backslash.
  const strings = [];
  JSON.parse(committed, (key, value) => { if (typeof value === 'string') strings.push(key, value); return value; });
  const all = strings.join(' ');
  for (const bad of [os.homedir(), os.userInfo().username, os.tmpdir(), '\\', '/Users/', '/home/', 'AppData']) {
    // The public repo slug in the command line is the one allowed place for the owner's name.
    assert.ok(!all.replaceAll('Bank848/Claude-Abo', '').toLowerCase().includes(bad.toLowerCase()), `contains ${bad}`);
  }
  assert.ok(sample.output.some((l) => l.includes('<demo home>/guard.mjs')));
});
test('the probe really ran: the demo hook blocked the dangerous command and let the control through', () => {
  const hook = sample.report.checks.find((c) => c.id === 'git-hook');
  assert.equal(hook.status, 'pass');
  assert.equal(hook.detail, 'blocked 1 of 1 dangerous test commands');
});
test('the terminal picture was recorded from this output and carries no metadata', () => {
  const seal = JSON.parse(text('site/data/capture.json'));
  const png = readFileSync(new URL('../site/media/audit-run.png', import.meta.url));
  assert.equal(seal.output, outputHash(sample.output), 'the sample changed: record the capture again (see assets/audit-demo.tape)');
  assert.equal(seal.png, createHash('sha256').update(png).digest('hex'));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [seal.width, seal.height]);
  const chunks = new Set();
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) chunks.add(png.toString('latin1', at + 4, at + 8));
  for (const c of chunks) assert.ok(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND', 'pHYs'].includes(c), `PNG chunk ${c}`);
});

test('the sample the page analyses is exactly what audit --export writes for the synthetic setup', async () => {
  assert.equal(text('site/data/sample-export.json'), await genSampleExport());
});
test('analysed the way a paste is, it gives the numbers on the hero slip and in the capture', async () => {
  const exported = text('site/data/sample-export.json');
  const catalog = await loadManifest(new URL('../catalog/skills.json', import.meta.url));
  const parsed = parsePasted(exported, catalog);
  assert.equal(parsed.error, null);
  assert.equal(parsed.partial, false);
  const report = analyze(parsed.inventory, catalog, { partial: parsed.partial });
  assert.deepEqual(report.totals, sample.report.totals);
  assert.deepEqual(report.estimate, sample.report.estimate);
  assert.deepEqual(report.checks, sample.report.checks);
  assert.deepEqual(report.cuts.map((c) => c.estTokens), sample.report.cuts.map((c) => c.estTokens));
  // Only the names differ: an export renames what is not in the public catalog.
  for (const c of report.cuts) assert.match(c.name, /^skill-\d+$/);
});
test('the sample export holds no path, user name or real skill name', () => {
  const exported = text('site/data/sample-export.json');
  for (const bad of [os.homedir(), os.userInfo().username, os.tmpdir(), '/Users/', '/home/', 'AppData', '.mjs']) {
    assert.ok(!exported.toLowerCase().includes(bad.toLowerCase()), `contains ${bad}`);
  }
  for (const s of JSON.parse(exported).skills) assert.match(s.name, /^skill-\d+$/);
});
