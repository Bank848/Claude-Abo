// The paste panel's behaviour, run against a small stand-in for the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildSite } from '../scripts/build-site.mjs';
import { htmlDocument, toHTML } from '../src/html-dom.mjs';

const exported = readFileSync(new URL('../site/data/sample-export.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
// The script imports ./src/..., which only exists in the built site.
const out = mkdtempSync(path.join(os.tmpdir(), 'abo-audit-page-'));
await buildSite({ root: fileURLToPath(new URL('..', import.meta.url)), out });
const { mount } = await import(pathToFileURL(path.join(out, 'audit.mjs')).href);
const tick = () => new Promise((r) => setTimeout(r, 0));

function page({ sampleOk = true } = {}) {
  const log = [];
  const element = (extra = {}) => {
    const on = {};
    return {
      value: '', textContent: '', hidden: false, on,
      addEventListener: (type, f) => { on[type] = f; },
      fire: async (type, event = {}) => { await on[type]?.(event); await tick(); },
      ...extra,
    };
  };
  const details = element({ open: false });
  let shown = null;
  const report = element({
    hidden: true,
    dataset: { sampleNote: 'NOTE' },
    closest: () => details,
    replaceChildren: (node) => { shown = node; },
    querySelector: () => ({ textContent: /result-head">([^<]+)</.exec(toHTML(shown))[1] }),
    focus: (o) => log.push(['focus', o?.preventScroll]),
    scrollIntoView: (o) => log.push(['scroll', o?.block]),
  });
  const ids = { report, paste: element(), ctx: element(), 'form-msg': element(), analyze: element() };
  const buttons = [element(), element()];
  const doc = {
    getElementById: (id) => ids[id],
    querySelectorAll: (sel) => (sel === '[data-sample]' ? buttons : []),
    createElement: (t) => Object.assign(htmlDocument.createElement(t), { classList: { add() {} } }),
    createElementNS: (ns, t) => htmlDocument.createElementNS(ns, t),
    createTextNode: (t) => htmlDocument.createTextNode(t),
  };
  const asked = [];
  const fetch = async (url) => {
    asked.push(url);
    if (url === 'data/catalog.json') return { ok: true, json: async () => ({ skills: [] }) };
    return { ok: sampleOk, status: sampleOk ? 200 : 404, text: async () => exported };
  };
  mount(doc, { fetch });
  return { ...ids, buttons, details, log, asked, html: () => toHTML(shown), shown: () => shown };
}

for (const which of [0, 1]) {
  test(`sample button ${which + 1} opens the panel, fills it, analyses it and moves to the report`, async () => {
    const p = page();
    p.ctx.value = '999';
    await p.buttons[which].fire('click');
    assert.equal(p.details.open, true);
    assert.equal(p.paste.value, exported);
    assert.equal(p.ctx.value, '', 'a /context total typed earlier is not the sample\'s');
    assert.equal(p.report.hidden, false);
    assert.match(p.html(), /Synthetic sample data, not your setup\.<\/strong> NOTE</);
    assert.match(p.html(), /~3,155 tokens per session/);
    assert.match(p.html(), /Likely range 2,840 to 3,471/);
    assert.equal(p['form-msg'].textContent, 'Report ready for the synthetic sample data: ~3,155 tokens per session.');
    assert.deepEqual(p.log, [['focus', true], ['scroll', 'start']]);
    assert.deepEqual(p.asked.sort(), ['data/catalog.json', 'data/sample-export.json']);
  });
}

test('the label goes away when the reader analyses their own paste, and focus stays put', async () => {
  const p = page();
  await p.buttons[0].fire('click');
  p.log.length = 0;
  p.paste.value = 'alpha\nbeta\n';
  await p.analyze.fire('click');
  assert.ok(!/Synthetic sample/i.test(p.html()));
  assert.equal(p['form-msg'].textContent, 'Report ready: ~240 tokens per session.');
  assert.deepEqual(p.log, []);
});

test('a sample that cannot be loaded says so and leaves the paste alone', async () => {
  const p = page({ sampleOk: false });
  p.paste.value = 'mine';
  await p.buttons[0].fire('click');
  assert.equal(p.paste.value, 'mine');
  assert.equal(p.shown(), null);
  assert.match(p['form-msg'].textContent, /sample could not be loaded/);
});
