import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderReport } from '../site/audit-view.mjs';
import { htmlDocument, toHTML } from '../src/html-dom.mjs';
import { analyze } from '../src/audit-core.mjs';
import { parsePasted } from '../src/parse-pasted.mjs';
import { buildSite } from '../scripts/build-site.mjs';

const sample = readFileSync(new URL('../site/data/sample-export.json', import.meta.url), 'utf8');
const render = (text, opts = {}, view = {}) => {
  const parsed = parsePasted(text, { skills: [] });
  return toHTML(renderReport(htmlDocument, analyze(parsed.inventory, { skills: [] }, { partial: parsed.partial, ...opts }), parsed, view));
};
const count = (html, re) => (html.match(re) ?? []).length;

test('the sample report has 4 parts, 5 checks and exactly one highlighted first cut', () => {
  const html = render(sample, {}, { sample: true });
  const part = (cls) => html.slice(html.indexOf(`<${cls}`), html.indexOf(`</${cls.split(' ')[0]}>`, html.indexOf(`<${cls}`)));
  assert.equal(count(part('ul class="bars"'), /<li>/g), 4);
  assert.equal(count(part('ul class="checks"'), /<li>/g), 5);
  assert.equal(count(html, /class="hl"/g), 1);
  assert.match(html, /<ol class="cuts"><li><span class="hl">git-history-cleanup: ~\d+ tokens<\/span>/);
  assert.match(html, /Sample data: a synthetic setup/);
  assert.match(html, /not measured/);
  assert.ok(!/ style=| on\w+=/.test(html));
});
test('a /context total adds a comparison line, and only the sample carries the sample tag', () => {
  const html = render(sample, { contextTokens: 3000 });
  assert.match(html, /Your \/context total: 3,000 tokens \(the estimate is \+\d+% off\)/);
  assert.ok(!html.includes('Sample data'));
});
test('pasted names are escaped, and a plain list shows one part and says what it cannot see', () => {
  const evil = JSON.stringify({ skills: [{ name: '<img src=x onerror=alert(1)>', origin: 'user', descChars: 400, descTokens: 100 }] });
  const html = render(evil);
  assert.ok(!html.includes('<img'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  const list = render('alpha\nbeta\n');
  assert.equal(count(list.slice(list.indexOf('<ul class="bars"'), list.indexOf('</ul>')), /<li>/g), 1);
  assert.match(list, /A plain name list cannot show hooks/);
});

const out = mkdtempSync(path.join(os.tmpdir(), 'abo-audit-'));
await buildSite({ root: fileURLToPath(new URL('..', import.meta.url)), out });
const page = readFileSync(path.join(out, 'audit.html'), 'utf8');

test('the built page has the report without JavaScript, at the #sample anchor, and labels above inputs', () => {
  assert.match(page, /<div class="result" id="sample" tabindex="-1">\s*<div class="report">/);
  assert.match(page, /~[\d,]+ tokens per session/);
  for (const id of ['paste', 'ctx']) assert.ok(page.indexOf(`<label for="${id}"`) < page.indexOf(`id="${id}"`), id);
});
test('the demo is a still poster that links to the recording', () => {
  assert.match(page, /<a href="media\/audit-demo\.gif">\s*<img src="media\/audit-demo-poster\.png" width="\d+" height="\d+"/);
  assert.ok(!/<img[^>]+\.gif|<video|autoplay/.test(page));
  readFileSync(path.join(out, 'media/audit-demo.gif'));
  readFileSync(path.join(out, 'media/audit-demo-poster.png'));
});
test('the Home slip shows the same numbers as the report', () => {
  const home = readFileSync(path.join(out, 'index.html'), 'utf8');
  const total = /(~[\d,]+) tokens per session/.exec(page)[1];
  const range = /Likely range ([\d,]+ to [\d,]+)\./.exec(page)[1];
  assert.ok(home.includes(`<p class="slip-big">${total} tokens</p>`));
  assert.ok(home.includes(`per session, likely ${range}`));
});
