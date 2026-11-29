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
});

// The declarations that apply to one selector, wherever it appears in motion.css.
const rules = () => blocks(motion).flatMap(([, body]) => blocks(body)).filter(([p]) => !p.startsWith('@'));
const declsFor = (selector) => {
  const found = rules().filter(([p]) => p.split(',').map((x) => x.trim()).includes(selector));
  assert.ok(found.length, `no rule for ${selector}`);
  return found.map(([, body]) => body).join(';');
};

test('the page load moment: line, slip, bar segments and first cut, once, 600 to 700 ms', () => {
  for (const sel of ['body.home main::before', 'body.home .slip', 'body.home .hero-bar .seg', 'body.home .hero-bar .b-cut']) {
    const [, ms] = /animation:\s*[\w-]+ (\d+)ms/.exec(declsFor(sel)) ?? [];
    assert.ok(Number(ms) >= 600 && Number(ms) <= 700, `${sel} ${ms}`);
    assert.match(declsFor(sel), /ease-out|cubic-bezier\(0\.16, 1, 0\.3, 1\)/, sel);
  }
  assert.match(motion, /@keyframes settle \{[^}]*\}\s*to \{ transform: rotate\(-0?\.6deg\); \}/);
});

test('the other movements follow a user action, at the planned lengths', () => {
  assert.match(declsFor('.copy[data-done] .tick'), /animation:\s*pop 180ms/);
  assert.match(declsFor('.tile'), /transition:\s*transform 180ms/);
  assert.match(declsFor('.map.q .tile.hit'), /transform:\s*scale\(1\.1\)/);
  assert.match(declsFor('#lanes.replaying .chip'), /animation:\s*travel 700ms/);
  assert.match(declsFor('#lanes.replaying .chip.danger'), /animation-name:\s*bounce/);
  assert.match(declsFor('#lanes.replaying .verdict.stopped'), /animation:\s*stamp 240ms [^;]*700ms/);
  assert.match(declsFor('.gl'), /transition:\s*transform 180ms/);
  for (const sel of ['.stop a:hover .gl', '.stop a:focus-visible .gl']) assert.match(declsFor(sel), /transform:\s*rotate\(/);
  assert.match(declsFor('details[open] > :not(summary)'), /animation:\s*drop 160ms/);
  assert.match(declsFor('html'), /scroll-behavior:\s*smooth/);
});

test('nothing is revealed by scrolling, and no page transition is left', () => {
  assert.ok(!/animation-timeline|view-timeline|scroll-timeline|view-transition/.test(motion));
  assert.ok(!/\.sweep|\.detail\b/.test(motion), 'rules for markup that no longer exists');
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
test('load animations run on Home only', () => {
  for (const [selector, body] of rules()) {
    if (/animation:\s*(rule-down|settle|grow-in|cut-pop)\b/.test(body)) {
      for (const one of selector.split(',')) assert.match(one.trim(), /^body\.home /);
    }
  }
});
test('every page loads motion.css after its own styles', () => {
  const head = readFileSync(new URL('../site/partials/head.html', import.meta.url), 'utf8');
  assert.ok(head.indexOf('{{styles}}') < head.indexOf('motion.css'));
});
