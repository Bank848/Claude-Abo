// Static page generator: site/pages/*.html hold only the <main> content plus front matter.
// Each is wrapped in site/partials/{head,header,footer}.html. There is no template language:
// {{name}} placeholders in the page and partials, and <!-- slot:name --> markers whose HTML the
// build renders (already escaped). Slot output is inserted last and never scanned again.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { escapeHtml } from '../src/html-dom.mjs';
import { parseFrontmatter } from '../src/frontmatter.mjs';
import { walk } from '../src/walk.mjs';

export const SITE_URL = 'https://bank848.github.io/Claude-Abo/';
const ABSOLUTE_ROOT = '/Claude-Abo/';
const FILE = /^[\w-]+(\/[\w-]+)*\.(css|mjs|js)$/;

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function fill(text, vars) {
  return text.replace(/\{\{([\w-]+)\}\}/g, (_, name) => {
    if (!own(vars, name)) throw new Error(`unknown placeholder {{${name}}}`);
    return String(vars[name]);
  });
}

// front matter `css`, `js` and `headScript` are space-separated file names inside the site folder.
function fileList(meta, key) {
  const names = String(meta[key] ?? '').split(/\s+/).filter(Boolean);
  for (const n of names) if (!FILE.test(n)) throw new Error(`front matter ${key}: "${n}" is not a site file name`);
  return names;
}

export async function readPartials(root) {
  const parts = {};
  for (const p of ['head', 'header', 'footer']) parts[p] = await readFile(path.join(root, 'site/partials', `${p}.html`), 'utf8');
  return parts;
}

// outRel is the published path, e.g. 'index.html' or 'learn/01-memory.html'.
export function renderPage({ partials, outRel, meta, content, vars, slots }) {
  for (const [k, v] of Object.entries(meta)) {
    if (/\.\.[\\/]/.test(String(v))) throw new Error(`front matter ${k} must not contain a ../ path`);
  }
  const nested = outRel.includes('/');
  const rootPrefix = String(meta.absolute) === 'true' ? ABSOLUTE_ROOT : '../'.repeat(outRel.split('/').length - 1);
  const text = (v) => escapeHtml(fill(String(v ?? ''), vars));
  const link = (key, tag) => fileList(meta, key).map((f) => `${tag(`${rootPrefix}${f}`)}\n`).join('');
  const all = {
    ...vars,
    root: rootPrefix,
    // Section links are bare #anchors on the main page and carry its address everywhere else.
    home: outRel === 'index.html' ? '' : `${rootPrefix}index.html`,
    title: text(meta.title),
    description: text(meta.description),
    canonical: SITE_URL + (outRel === 'index.html' ? '' : outRel),
    headScript: link('headScript', (f) => `<script src="${f}"></script>`),
    styles: link('css', (f) => `<link rel="stylesheet" href="${f}">`),
    scripts: link('js', (f) => `<script type="module" src="${f}"></script>`),
    bodyAttr: meta.bodyClass ? ` class="${text(meta.bodyClass)}"` : '',
  };
  let header = fill(partials.header, all);
  if (meta.nav) header = header.replace(`data-nav="${meta.nav}"`, `data-nav="${meta.nav}" aria-current="${nested ? 'true' : 'page'}"`);
  const body = fill(content, all).replace(/<!-- slot:([\w-]+) -->/g, (_, name) => {
    if (!own(slots, name)) throw new Error(`unknown slot ${name}`);
    return slots[name]({ root: rootPrefix });
  });
  return fill(partials.head, all) + header + body + fill(partials.footer, all);
}

export async function writePage(out, outRel, html) {
  const file = path.join(out, outRel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}

// Replaces <!-- include:assets/NAME --> with that file's text (static markup, no runtime HTML parsing).
async function includeAssets(root, html) {
  const parts = [];
  let last = 0;
  for (const m of html.matchAll(/<!-- include:([A-Za-z0-9_./-]+) -->/g)) {
    parts.push(html.slice(last, m.index));
    const src = path.join(root, 'site', m[1]);
    const allowed = m[1].startsWith('assets/') && !m[1].includes('..');
    parts.push(allowed && existsSync(src) ? (await readFile(src, 'utf8')).trim() : '');
    last = m.index + m[0].length;
  }
  parts.push(html.slice(last));
  return parts.join('');
}

export async function renderPages({ root, out, vars, slots }) {
  const names = (await walk(root, 'site/pages')).filter((f) => f.endsWith('.html')).sort();
  if (!names.length) return;
  const partials = await readPartials(root);
  for (const rel of names) {
    const outRel = rel.slice('site/pages/'.length);
    const text = (await readFile(path.join(root, rel), 'utf8')).replace(/\r\n/g, '\n');
    const { data, body } = parseFrontmatter(text);
    const content = await includeAssets(root, body);
    await writePage(out, outRel, renderPage({ partials, outRel, meta: data, content, vars, slots }));
  }
}
