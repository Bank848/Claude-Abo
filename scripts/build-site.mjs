// Builds _site/: static site files, the browser-safe src modules and data/catalog.json. No bundler.
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../src/frontmatter.mjs';
import { loadManifest } from '../src/manifest.mjs';
import { estimateTokens } from '../src/tokens.mjs';
import { legacyTarget } from '../site/legacy-map.mjs';
import { renderReport, renderSlip } from '../site/audit-view.mjs';
import { analyze } from '../src/audit-core.mjs';
import { parsePasted } from '../src/parse-pasted.mjs';
import { htmlDocument, toHTML } from '../src/html-dom.mjs';
import { legendFacts, legendLines, renderRows } from '../site/catalog.mjs';
import { EXAMPLE, pickable, rank, renderPick } from '../site/pick.mjs';
import { renderPages } from './render-pages.mjs';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

async function descTokens(root, skill) {
  if (!skill.path) return null;
  try {
    const { data } = parseFrontmatter(await readFile(path.join(root, skill.path, 'SKILL.md'), 'utf8'));
    return estimateTokens(`${data.description ?? ''} ${data.when_to_use ?? ''}`.trim());
  } catch { return null; }
}

// Pre-rendered parts of pages, so they are there at first paint and without JavaScript.
// A slot whose data is missing is simply not offered, and a page that asks for it fails the build.
async function pageSlots(root, catalog) {
  const el = (tag, text, attrs = {}) => {
    const e = htmlDocument.createElement(tag);
    e.textContent = text;
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  const categories = [...new Set(catalog.skills.map((s) => s.category).filter(Boolean))].sort();
  const slots = {
    legend: () => toHTML(...legendLines(legendFacts(catalog.skills)).map((line) => el('p', line))),
    'category-options': () => toHTML(...categories.map((c) => el('option', c, { value: c }))),
    'catalog-rows': () => toHTML(...renderRows(htmlDocument, catalog.skills)),
    'pick-list': () => toHTML(...renderPick(htmlDocument, rank(EXAMPLE, pickable(catalog.skills)))),
  };
  let text = null;
  try { text = await readFile(path.join(root, 'site/data/sample-export.json'), 'utf8'); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  if (text !== null) {
    const parsed = parsePasted(text, catalog);
    if (parsed.error) throw new Error(`site/data/sample-export.json: ${parsed.error}`);
    const report = analyze(parsed.inventory, catalog, { partial: parsed.partial });
    slots['sample-report'] = () => toHTML(renderReport(htmlDocument, report, parsed, { sample: true }));
    slots['sample-slip'] = () => toHTML(renderSlip(htmlDocument, report));
  }
  return slots;
}

export async function buildSite({ root, out }) {
  await mkdir(path.join(out, 'data'), { recursive: true });
  const sources = ['pages', 'partials'].map((d) => path.resolve(root, 'site', d));
  await cp(path.join(root, 'site'), out, { recursive: true, filter: (src) => !sources.includes(path.resolve(src)) });

  await mkdir(path.join(out, 'src'), { recursive: true });
  for (const f of (await readdir(path.join(root, 'src'))).filter((n) => n.endsWith('.mjs'))) {
    const text = await readFile(path.join(root, 'src', f), 'utf8');
    if (text.split(/\r?\n/, 1)[0].trim() === '// @browser-safe') await writeFile(path.join(out, 'src', f), text);
  }

  const manifest = await loadManifest(path.join(root, 'catalog/skills.json'));
  const skills = [];
  for (const s of manifest.skills) skills.push({ ...s, descTokens: await descTokens(root, s) });
  await writeFile(path.join(out, 'data/catalog.json'), `${JSON.stringify({ skills, count: skills.length })}\n`);

  // Lessons arrive with the /learn module; the file always exists so the page can fetch it.
  const lessons = [];
  try {
    const dir = path.join(root, 'learn/lessons');
    const names = (await readdir(dir)).filter((n) => n.endsWith('.md')).sort();
    await mkdir(path.join(out, 'learn'), { recursive: true });
    for (const [i, n] of names.entries()) {
      const text = await readFile(path.join(dir, n), 'utf8');
      await writeFile(path.join(out, 'learn', n), text);
      const { data } = parseFrontmatter(text.split(String.fromCharCode(13)).join(''));
      lessons.push({ id: n.replace(/\.md$/, ''), title: String(data.title ?? /^#\s+(.+)$/m.exec(text)?.[1] ?? n).trim(), order: Number.isFinite(Number(data.order)) && String(data.order ?? '').trim() !== '' ? Number(data.order) : i + 1, minutes: Number(data.minutes) || null });
    }
  } catch { /* no lessons yet */ }
  await writeFile(path.join(out, 'data/lessons.json'), `${JSON.stringify(lessons)}\n`);

  // A classic script, so Home can redirect old #anchors before first paint.
  const ids = JSON.stringify(lessons.map((l) => l.id));
  await writeFile(path.join(out, 'legacy-hash.js'), `(function(){var t=(${legacyTarget})(location.hash,${ids});if(t)location.replace(t)})();
`);

  const pointers = skills.filter((s) => s.status === 'pointer').length;
  const minutes = lessons.map((l) => l.minutes).filter(Boolean);
  const vars = {
    skills: skills.length,
    bundled: skills.length - pointers,
    pointers,
    lessons: lessons.length,
    lessonsWord: WORDS[lessons.length] ?? String(lessons.length),
    minMinutes: minutes.length ? Math.min(...minutes) : 0,
    maxMinutes: minutes.length ? Math.max(...minutes) : 0,
  };
  // The demo recording lives with the README assets; pages link to it, nothing plays it.
  try {
    await mkdir(path.join(out, 'media'), { recursive: true });
    await cp(path.join(root, 'assets/audit-demo.gif'), path.join(out, 'media/audit-demo.gif'));
  } catch (e) { if (e.code !== 'ENOENT') throw e; }

  await renderPages({ root, out, vars, slots: await pageSlots(root, { skills }) });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  await buildSite({ root, out: path.join(root, '_site') });
  process.stdout.write('site built in _site/\n');
}
