import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../site/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const motion = read('motion.css');

// The top-level rules of a stylesheet as [prelude, body] pairs.
function blocks(css) {
  const out = [];
  let depth = 0;
  let start = 0;
  let open = 0;
  for (let i = 0; i < css.length; i++) {
    if (css[i] === '{') { if (depth++ === 0) open = i; }
    else if (css[i] === '}' && --depth === 0) {
      out.push([css.slice(start, open).trim(), css.slice(open + 1, i)]);
      start = i + 1;
    }
  }
  assert.equal(depth, 0, 'unbalanced braces');
  return out;
}

test('all motion sits inside prefers-reduced-motion: no-preference', () => {
  for (const [prelude] of blocks(motion)) assert.equal(prelude, '@media (prefers-reduced-motion: no-preference)');
  assert.match(motion, /@view-transition \{ navigation: auto; \}/);
});
test('no other stylesheet moves anything', () => {
  for (const f of readdirSync(new URL('../site/', import.meta.url)).filter((n) => n.endsWith('.css') && n !== 'motion.css')) {
    assert.ok(!/@keyframes|@view-transition|(?<![\w-])(animation|transition)(-[\w-]+)?\s*:|scroll-behavior/.test(read(f)), f);
  }
});
test('keyframes move only transform and opacity, and nothing loops', () => {
  const frames = blocks(motion).flatMap(([, body]) => blocks(body)).filter(([p]) => p.startsWith('@keyframes'));
  assert.ok(frames.length >= 7);
  for (const [name, body] of frames) {
    for (const [, step] of blocks(body)) {
      for (const decl of step.split(';').map((d) => d.trim()).filter(Boolean)) assert.match(decl, /^(transform|opacity)\s*:/, name);
    }
  }
  assert.ok(!/infinite|will-change|animation-iteration-count/.test(motion));
});
test('the one load moment runs on Home only', () => {
  for (const [sel] of motion.matchAll(/[^{};]+(?=\{[^{}]*animation:\s*(rule-down|settle)\b)/g)) assert.match(sel.trim(), /^body\.home /);
  assert.equal(motion.match(/animation:\s*(rule-down|settle)\b/g).length, 2);
});
test('every page loads motion.css after its own styles', () => {
  const head = readFileSync(new URL('../site/partials/head.html', import.meta.url), 'utf8');
  assert.ok(head.indexOf('{{styles}}') < head.indexOf('motion.css'));
});
