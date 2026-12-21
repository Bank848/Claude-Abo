import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderReport } from '../site/audit-view.mjs';
import { htmlDocument, toHTML } from '../src/html-dom.mjs';
import { analyze } from '../src/audit-core.mjs';
import { parsePasted } from '../src/parse-pasted.mjs';

const skill = (name, descTokens) => ({ name, origin: 'user', descChars: descTokens * 4, descTokens });
const sample = JSON.stringify({ skills: [skill('git-history-cleanup', 122), skill('email-drafts', 90)] });
const render = (text, opts = {}) => {
  const parsed = parsePasted(text, { skills: [] });
  return toHTML(renderReport(htmlDocument, analyze(parsed.inventory, { skills: [] }, { partial: parsed.partial, ...opts }), parsed));
};
const count = (html, re) => (html.match(re) ?? []).length;

test('a report has 4 parts, 5 checks and exactly one highlighted first cut', () => {
  const html = render(sample);
  const part = (cls) => html.slice(html.indexOf(`<${cls}`), html.indexOf(`</${cls.split(' ')[0]}>`, html.indexOf(`<${cls}`)));
  assert.equal(count(part('ul class="bars"'), /<li>/g), 4);
  assert.equal(count(part('ul class="checks"'), /<li>/g), 5);
  assert.equal(count(html, /class="hl"/g), 1);
  assert.match(html, /<ol class="cuts"><li><span class="hl">git-history-cleanup: ~\d+ tokens<\/span>/);
  assert.match(html, /not measured/);
  assert.ok(!/ style=| on\w+=/.test(html));
});
test('a /context total adds a comparison line', () => {
  const html = render(sample, { contextTokens: 200 });
  assert.match(html, /Your \/context total: 200 tokens \(the estimate is \+\d+% off\)/);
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

test('a report on the sample says so first; a report on a paste never does', () => {
  const parsed = parsePasted(sample, { skills: [] });
  const report = analyze(parsed.inventory, { skills: [] });
  const marked = toHTML(renderReport(htmlDocument, report, parsed, { sampleNote: 'Names are <renamed>.' }));
  assert.match(marked, /^<div class="report"><p class="result-sample"><strong>Synthetic sample data, not your setup\.<\/strong> Names are &lt;renamed&gt;\.<\/p>/);
  assert.ok(!/result-sample|Synthetic sample/.test(render(sample)));
});
