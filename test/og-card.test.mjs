// The social share card: made from the site's own headline, colours and sample numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../scripts/build-site.mjs';
import { buildOgHtml, stripPng } from '../scripts/render-og.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const text = (f) => readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');
const sha = (data) => createHash('sha256').update(data).digest('hex');
const chunks = (png) => {
  const out = [];
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) out.push(png.toString('latin1', at + 4, at + 8));
  return out;
};
const headline = /<h1 id="hero-h">([^<]+)<\/h1>/.exec(text('site/pages/index.html'))[1];
const words = (html) => html.replace(/<style>[\s\S]*?<\/style>|<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the card source says what the page says, with the sample numbers labelled as a synthetic estimate', async () => {
  const html = await buildOgHtml({ root });
  assert.equal(headline, 'See what your setup costs Claude before you type.');
  const shown = words(html);
  for (const part of [headline, 'Claude-Abo', '~3,155 tokens per session', 'CLAUDE.md 1,185', 'Skills (24) 1,970', 'likely 2,840 to 3,471', 'Estimate from a synthetic sample setup, not a measurement.']) {
    assert.ok(shown.includes(part), part);
  }
  assert.match(html, /<svg class="hero-bar"/);
  // No mark without words beside it: the bar's cut segment and range whisker are not drawn here.
  assert.match(html, /\.hero-bar \.b-cut, \.hero-bar \.range \{ display: none; \}/);
  assert.ok(!/picks the skill/i.test(html));
});

test('the card uses the site colours and system fonts, and loads nothing', async () => {
  const html = await buildOgHtml({ root });
  const tokens = /:root \{[\s\S]*?\n\}/.exec(text('site/style.css'))[0];
  assert.ok(html.includes(tokens));
  assert.ok(!/<link|<script|@font-face|@import|url\(|https?:\/\/(?!www\.w3\.org)/.test(html));
  assert.ok(!/\{\{/.test(html));
});

test('the committed picture was rendered from that source, is 1200x630 and has no metadata', async () => {
  const png = readFileSync(path.join(root, 'site/og-card-1200x630.png'));
  const seal = JSON.parse(text('assets/og-card.json'));
  assert.equal(seal.source, sha(await buildOgHtml({ root })), 'the card source changed: run node scripts/render-og.mjs');
  assert.equal(seal.png, sha(png));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  for (const c of chunks(png)) assert.ok(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'].includes(c), `PNG chunk ${c}`);
});

test('stripPng drops every chunk that is not needed to draw the picture', () => {
  const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, data, Buffer.alloc(4)]);
  };
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const dirty = Buffer.concat([signature, chunk('IHDR', Buffer.alloc(13)), chunk('tEXt', Buffer.from('path')), chunk('eXIf', Buffer.alloc(2)), chunk('IDAT', Buffer.alloc(3)), chunk('IEND', Buffer.alloc(0))]);
  assert.deepEqual(chunks(stripPng(dirty)), ['IHDR', 'IDAT', 'IEND']);
});

test('every page describes the share picture in words', async () => {
  const out = mkdtempSync(path.join(os.tmpdir(), 'abo-og-'));
  await buildSite({ root, out });
  const lesson = `learn/${readdirSync(path.join(root, 'learn/lessons')).filter((n) => n.endsWith('.md')).sort()[0].slice(0, -3)}.html`;
  for (const f of ['index.html', '404.html', lesson]) {
    const html = readFileSync(path.join(out, f), 'utf8');
    for (const re of [/<meta property="og:image:alt" content="([^"]+)">/, /<meta name="twitter:image:alt" content="([^"]+)">/]) {
      const alt = re.exec(html)?.[1];
      assert.ok(alt, `${f} ${re.source}`);
      for (const part of ['Claude-Abo', headline, '3,155', 'synthetic']) assert.ok(alt.includes(part), `${f} ${part}`);
    }
  }
});
