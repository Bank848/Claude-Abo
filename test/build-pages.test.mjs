import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildSite } from '../scripts/build-site.mjs';

const REPO = new URL('..', import.meta.url);

// A temp root with the real partials and the pages given as { 'name.html': text }.
async function fixture(pages) {
  const root = await mkdtemp(path.join(tmpdir(), 'abo-pages-'));
  for (const d of ['site/pages/learn', 'src', 'catalog']) await mkdir(path.join(root, d), { recursive: true });
  await cp(new URL('catalog/skills.json', REPO), path.join(root, 'catalog/skills.json'));
  await cp(new URL('site/partials/', REPO), path.join(root, 'site/partials'), { recursive: true });
  for (const [name, text] of Object.entries(pages)) await writeFile(path.join(root, 'site/pages', name), text);
  return root;
}
const page = (front, body) => `---\n${front}\n---\n${body}\n`;
const A = page('title: First | Claude-Abo\ndescription: One "quoted" <page>\nnav: audit', '<h1>First</h1>');
const B = page('title: Second ({{skills}}) | Claude-Abo\ndescription: Two\nnav: skills', '<h1>Second</h1><a href="{{root}}audit.html">a</a>');
const C = page('title: Deep\ndescription: Three\nnav: learn', '<h1>Deep</h1><a href="{{root}}learn.html">l</a>');

async function build(pages) {
  const root = await fixture(pages);
  const out = path.join(root, '_site');
  await buildSite({ root, out });
  return { out, read: (f) => readFile(path.join(out, f), 'utf8') };
}
const strip = (html, tag) => new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`).exec(html)[0].replace(/ aria-current="[^"]*"/g, '');

test('each page gets its own title, description and og tags, escaped', async () => {
  const { read } = await build({ 'one.html': A, 'two.html': B });
  const one = await read('one.html');
  const two = await read('two.html');
  assert.match(one, /<title>First \| Claude-Abo<\/title>/);
  assert.match(one, /<meta property="og:title" content="First \| Claude-Abo">/);
  assert.match(one, /content="One &quot;quoted&quot; &lt;page&gt;"/);
  assert.match(two, /<title>Second \(76\) \| Claude-Abo<\/title>/);
  assert.match(two, /<meta property="og:title" content="Second \(76\) \| Claude-Abo">/);
  assert.match(two, /<link rel="canonical" href="https:\/\/bank848\.github\.io\/Claude-Abo\/two\.html">/);
});
test('only the matching nav link is current, and header, footer and CSP are identical', async () => {
  const { read } = await build({ 'one.html': A, 'two.html': B });
  const one = await read('one.html');
  const two = await read('two.html');
  assert.equal(one.match(/<a [^>]*aria-current="page"[^>]*>/g).length, 1);
  assert.match(one, /data-nav="audit" aria-current="page"/);
  assert.match(two, /data-nav="skills" aria-current="page"/);
  for (const tag of ['header', 'footer']) assert.equal(strip(one, tag), strip(two, tag));
  const csp = (h) => /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(h)[1];
  assert.equal(csp(one), csp(two));
  assert.equal(csp(one), "default-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'");
});
test('{{root}} is ../ under learn/, and a page there marks Learn as current "true"', async () => {
  const { read } = await build({ 'learn/deep.html': C });
  const deep = await read('learn/deep.html');
  assert.match(deep, /<a href="\.\.\/learn\.html">l<\/a>/);
  assert.match(deep, /href="\.\.\/style\.css"/);
  assert.match(deep, /data-nav="learn" aria-current="true"/);
});
test('absolute pages use the /Claude-Abo/ root', async () => {
  const { read } = await build({ '404.html': page('title: Gone\ndescription: Gone\nabsolute: true', '<h1>Gone</h1>') });
  assert.match(await read('404.html'), /href="\/Claude-Abo\/style\.css"/);
});
test('sources of pages and partials are not published', async () => {
  const { out } = await build({ 'one.html': A });
  assert.ok(!existsSync(path.join(out, 'pages')));
  assert.ok(!existsSync(path.join(out, 'partials')));
});
test('an unknown placeholder or slot fails the build', async () => {
  await assert.rejects(build({ 'one.html': page('title: T\ndescription: D', '<p>{{nope}}</p>') }), /unknown placeholder \{\{nope\}\}/);
  await assert.rejects(build({ 'one.html': page('title: T\ndescription: D', '<!-- slot:nope -->') }), /unknown slot nope/);
});
test('a ../ path in front matter is refused', async () => {
  await assert.rejects(build({ 'one.html': page('title: T\ndescription: D\ncss: ../secret.css', '<p></p>') }), /front matter/);
});
test('the terminal-text slot escapes whatever the sample holds', async () => {
  const root = await fixture({ 'one.html': page('title: A\ndescription: B', '<h1>A</h1>\n<!-- slot:terminal-text -->') });
  await mkdir(path.join(root, 'site/data'), { recursive: true });
  const output = ['Estimated fixed context: <script>alert(1)</script> <!-- slot:terminal-text -->', 'range', '', 'What to cut first', '  -  {{skills}}', '', 'Safety checklist', '  [ok]  x'];
  const sample = JSON.parse(await readFile(new URL('site/data/sample.json', REPO), 'utf8'));
  await writeFile(path.join(root, 'site/data/sample.json'), JSON.stringify({ ...sample, output }));
  const out = path.join(root, '_site');
  await buildSite({ root, out });
  const html = await readFile(path.join(out, 'one.html'), 'utf8');
  assert.ok(!html.includes('<script>alert(1)'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt; &lt;!-- slot:terminal-text --&gt;'));
  assert.ok(html.includes('{{skills}}'));
  assert.equal(html.match(/class="term-text"/g).length, 1);
});
