import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const css = await readFile(new URL('../site/style.css', import.meta.url), 'utf8');

function tokens(block) {
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) out[m[1]] = m[2];
  return out;
}
const dark = tokens(css.slice(css.indexOf(':root {'), css.indexOf('* { box-sizing')));

const lin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
export function ratio(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// [foreground, background, minimum]
const TEXT = [
  ['warn', 'surface', 4.5], // the sample-data label
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['muted', 'bg', 4.5], ['muted', 'surface', 4.5],
  ['accent', 'bg', 4.5], ['accent', 'surface', 4.5], ['accent-text', 'accent', 4.5],
  ['mark-text', 'mark', 4.5], ['margin', 'surface', 4.5], ['margin', 'bg', 4.5],
  ['ok', 'bg', 4.5], ['ok', 'surface', 4.5], ['focus', 'bg', 3], ['focus', 'surface', 3],
  ['faint', 'surface', 3], ['faint', 'bg', 3],
  ['warn', 'bg', 4.5], ['warn', 'surface', 4.5], ['pencil', 'bg', 4.5], ['pencil', 'surface', 4.5],
  ['text', 'tile', 4.5], ['bg', 'mark-text', 4.5],
];
// Shapes that carry meaning in the pictures: squares and their outlines, dots, dashed and plain lines.
// A square's fill is faint on purpose, so its outline is what has to reach 3:1.
const SHAPES = [
  ['tile-b', 'bg', 3], ['tile-b', 'surface', 3], ['accent', 'bg', 3], ['accent', 'surface', 3], ['accent', 'tile', 3],
  ['warn', 'bg', 3], ['warn', 'surface', 3], ['faint', 'bg', 3], ['faint', 'surface', 3], ['margin', 'bg', 3],
  ['text', 'bg', 3], ['text', 'surface', 3],
];

test('the site is dark only: one set of tokens, no scheme switching and no theme toggle', async () => {
  assert.equal(css.match(/:root[^{]*\{/g).length, 1);
  assert.match(css, /color-scheme: dark;/);
  assert.ok(!/color-scheme: light|data-theme/.test(css));
  const dir = new URL('../site/', import.meta.url);
  for (const f of (await readdir(dir)).filter((n) => /\.(css|mjs)$/.test(n))) {
    assert.ok(!/prefers-color-scheme|data-theme/.test(await readFile(new URL(f, dir), 'utf8')), f);
  }
  const head = await readFile(new URL('partials/head.html', dir), 'utf8');
  assert.match(head, /<meta name="color-scheme" content="dark">/);
});

test('site colours meet WCAG AA', () => {
  for (const [fg, bg, min] of [...TEXT, ...SHAPES]) {
    assert.ok(dark[fg] && dark[bg], `missing --${fg} or --${bg}`);
    const r = ratio(dark[fg], dark[bg]);
    assert.ok(r >= min, `--${fg} on --${bg} is ${r.toFixed(2)}, needs ${min}`);
  }
});
