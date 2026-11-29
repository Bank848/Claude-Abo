// Builds _site/: static site files, the browser-safe src modules and data/catalog.json. No bundler.
import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontmatter } from '../src/frontmatter.mjs';
import { loadManifest } from '../src/manifest.mjs';
import { estimateTokens } from '../src/tokens.mjs';
import { escapeHtml, htmlDocument, toHTML } from '../src/html-dom.mjs';
import {
  accuracyRange, accuracyRows, calibrationTable, heroBar, lessonTrack, pickListing, skillCards, skillList,
  skillTiles, terminalAlt, terminalText, waffle,
} from '../src/figures.mjs';
import { legendFacts, upstreamUrl } from '../site/catalog.mjs';
import { markdownToHtml } from '../src/md-html.mjs';
import { analyze } from '../src/audit-core.mjs';
import { parsePasted } from '../src/parse-pasted.mjs';
import { readPartials, renderPage, renderPages, writePage } from './render-pages.mjs';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

async function descTokens(root, skill) {
  if (!skill.path) return null;
  try {
    const { data } = parseFrontmatter(await readFile(path.join(root, skill.path, 'SKILL.md'), 'utf8'));
    return estimateTokens(`${data.description ?? ''} ${data.when_to_use ?? ''}`.trim());
  } catch { return null; }
}

async function optionalJson(root, file) {
  try { return JSON.parse(await readFile(path.join(root, file), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}

// The numbers the page states, and the pictures made from them, so both are there at first paint and
// without JavaScript. A value or slot whose data file is missing is simply not offered, and a page
// that asks for it fails the build.
function pageData({ skills, lessons, sample, sampleExport, capture, calibration }) {
  const facts = legendFacts(skills);
  const spdx = (id) => skills.filter((s) => s.license?.spdx === id).length;
  const mit = spdx('MIT');
  const apache = spdx('Apache-2.0');
  const unclear = spdx('NOASSERTION');
  const otherLicences = skills.length - mit - apache - unclear;
  const issueSkills = skills.filter((s) => s.knownIssues?.length);
  const n = (v) => v.toLocaleString('en-US');

  const vars = {
    tested: facts.tested,
    issues: facts.issues,
    testedLine: facts.tested === 0 ? `No skill has a test date yet (0 of ${facts.total}).` : `${facts.tested} of ${facts.total} skills have a test date.`,
    licenceLine: `${mit} MIT, ${apache} Apache-2.0, ${unclear} unclear${otherLicences ? `, ${otherLicences} other` : ''}`,
    nonMit: skills.length - mit,
    totalMinutes: lessons.reduce((sum, l) => sum + (l.minutes ?? 0), 0),
    firstLesson: lessons[0]?.id ?? '',
    // Words for the share picture; the numbers are added when there is a sample.
    ogAlt: 'Claude-Abo: See what your setup costs Claude before you type.',
  };
  const link = (s) => `<a href="#s-${escapeHtml(s.name)}">${escapeHtml(s.name)}</a>`;
  const slots = {
    'skill-map': () => skillTiles(skills),
    'skill-cards': () => skillCards(skills),
    'skill-list': () => skillList(skills),
    'pick-listing': () => pickListing(skills),
    'lesson-track': () => lessonTrack(lessons),
    'waffle-source': () => waffle([[facts.bundled, ''], [facts.pointers, 'p']]),
    'waffle-licence': () => waffle([[mit, ''], [apache, 'a'], [unclear + otherLicences, 'u']]),
    'waffle-tested': () => waffle([[facts.tested, ''], [facts.total - facts.tested, 'e']]),
    'non-mit-list': () => `<ul>${skills.filter((s) => s.license?.spdx !== 'MIT').map((s) => {
      const url = upstreamUrl(s);
      const name = s.license?.spdx === 'NOASSERTION' ? 'unclear' : s.license?.spdx ?? 'unclear';
      return `<li>${link(s)}: ${escapeHtml(name)}${s.pointer?.note ? `. ${escapeHtml(s.pointer.note)}` : ''}${url ? ` (<a href="${escapeHtml(url)}" rel="noopener noreferrer">upstream</a>)` : ''}</li>`;
    }).join('\n')}</ul>`,
    'issue-list': () => `<ul>${issueSkills.map((s) => `<li>${link(s)}: ${escapeHtml(s.knownIssues.join('; '))}</li>`).join('\n')}</ul>`,
  };

  if (sample) {
    const { totals, estimate, cuts } = sample.report;
    Object.assign(vars, {
      sampleTotal: n(totals.fixedTokens),
      sampleLow: n(estimate.low),
      sampleHigh: n(estimate.high),
      sampleMemory: n(totals.claudeMdTokens),
      sampleSkillCount: totals.skills,
      sampleSkillTokens: n(totals.skillTokens),
      cutName: escapeHtml(cuts[0].name),
      cutTokens: n(cuts[0].estTokens),
    });
    vars.ogAlt += ` A token bar shows about ${n(totals.fixedTokens)} tokens per session, an estimate from a synthetic sample setup.`;
    slots['hero-bar'] = () => heroBar(sample);
    slots['terminal-text'] = () => terminalText(sample.output);
  }
  if (sample && sampleExport) {
    // Analysed here the way the page will do it, so the note names what the reader will see.
    const catalog = { skills };
    const parsed = parsePasted(JSON.stringify(sampleExport), catalog);
    const alias = analyze(parsed.inventory, catalog, { partial: parsed.partial }).cuts[0].name;
    vars.sampleNote = escapeHtml(`An export renames skills that are not in the public catalog, so ${sample.report.cuts[0].name}, the first cut at the top of this page, is listed here as ${alias}.`);
  }
  if (sample && capture) {
    slots['terminal-shot'] = ({ root }) => `<img src="${root}media/audit-run.png" width="${Number(capture.width)}" height="${Number(capture.height)}" loading="lazy" decoding="async" alt="${escapeHtml(terminalAlt(sample))}">`;
  }
  if (calibration) {
    Object.assign(vars, {
      calibDate: escapeHtml(calibration.date),
      calibVersion: escapeHtml(calibration.version),
      accuracyRange: accuracyRange(calibration.rows),
    });
    slots.accuracy = () => accuracyRows(calibration.rows);
    slots['calibration-table'] = () => calibrationTable(calibration.rows);
  }
  return { vars, slots };
}

const text = (tag, content, attrs = {}) => {
  const e = htmlDocument.createElement(tag);
  e.textContent = content;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const tag = (name, attrs, ...children) => {
  const e = text(name, '', attrs);
  e.append(...children.map((c) => (typeof c === 'string' ? htmlDocument.createTextNode(c) : c)));
  return e;
};

function lessonBody(lessons, i, { text: md, uses }) {
  const l = lessons[i];
  const meta = [l.minutes ? `${l.minutes} minutes.` : ''];
  if (uses.length) {
    meta.push(' Uses ');
    uses.forEach((u, k) => {
      if (k) meta.push(k === uses.length - 1 ? ' and ' : ', ');
      meta.push(text('code', u));
    });
    meta.push('.');
  }
  const pager = [text('a', 'All lessons', { href: '../index.html#learn' })];
  if (i > 0) pager.unshift(text('a', `Previous: ${lessons[i - 1].title}`, { href: `${lessons[i - 1].id}.html` }));
  if (i < lessons.length - 1) pager.push(text('a', `Next: ${lessons[i + 1].title}`, { href: `${lessons[i + 1].id}.html` }));
  return [
    toHTML(tag('p', { class: 'crumb' }, text('a', 'Learn', { href: '../index.html#learn' }), ` / Lesson ${i + 1} of ${lessons.length}`)),
    '<article class="lesson" aria-labelledby="lesson-h">',
    toHTML(tag('header', { class: 'page-head' }, text('h1', l.title, { id: 'lesson-h' }), tag('p', {}, ...meta))),
    toHTML(tag('p', { class: 'run' }, 'Run it in Claude Code: ', text('code', `/learn ${l.id}`))),
    markdownToHtml(md),
    toHTML(text('button', 'Mark as done', { class: 'btn quiet needs-js', type: 'button', id: 'done', 'data-lesson': l.id })),
    toHTML(tag('nav', { class: 'pager', 'aria-label': 'Lessons' }, ...pager)),
    '</article>',
    '',
  ].join('\n');
}

// One page per lesson, so each has its own address and reads without JavaScript.
async function renderLessons({ root, out, vars, lessons, lessonText }) {
  if (!lessons.length) return;
  let partials;
  try { partials = await readPartials(root); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  for (const [i, l] of lessons.entries()) {
    const outRel = `learn/${l.id}.html`;
    const meta = { title: `${l.title} | Claude-Abo`, description: `Lesson ${i + 1} of the Claude-Abo lessons: ${l.title}.`, nav: 'learn', css: 'learn.css', js: 'learn.mjs' };
    // The body goes in as a slot, so nothing in a lesson is read as a placeholder.
    const html = renderPage({ partials, outRel, meta, content: '<!-- slot:lesson -->\n', vars, slots: { lesson: () => lessonBody(lessons, i, lessonText.get(l.id)) } });
    await writePage(out, outRel, html);
  }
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
  const lessonText = new Map(); // id -> { text, uses }, for the lesson pages
  try {
    const dir = path.join(root, 'learn/lessons');
    const names = (await readdir(dir)).filter((n) => n.endsWith('.md')).sort();
    await mkdir(path.join(out, 'learn'), { recursive: true });
    for (const [i, n] of names.entries()) {
      const text = await readFile(path.join(dir, n), 'utf8');
      await writeFile(path.join(out, 'learn', n), text);
      const { data } = parseFrontmatter(text.split(String.fromCharCode(13)).join(''));
      // `uses` is a YAML list; the small frontmatter reader joins it into "- a - b".
      lessonText.set(n.replace(/\.md$/, ''), { text, uses: String(data.uses ?? '').split(/(?:^|\s+)-\s+/).filter(Boolean) });
      lessons.push({ id: n.replace(/\.md$/, ''), title: String(data.title ?? /^#\s+(.+)$/m.exec(text)?.[1] ?? n).trim(), order: Number.isFinite(Number(data.order)) && String(data.order ?? '').trim() !== '' ? Number(data.order) : i + 1, minutes: Number(data.minutes) || null });
    }
  } catch { /* no lessons yet */ }
  lessons.sort((a, b) => a.order - b.order);
  await writeFile(path.join(out, 'data/lessons.json'), `${JSON.stringify(lessons)}\n`);

  const pointers = skills.filter((s) => s.status === 'pointer').length;
  const minutes = lessons.map((l) => l.minutes).filter(Boolean);
  const vars = {
    skills: skills.length,
    bundled: skills.length - pointers,
    pointers,
    lessons: lessons.length,
    lessonsWord: WORDS[lessons.length] ?? String(lessons.length),
    lessonsInline: (WORDS[lessons.length] ?? String(lessons.length)).toLowerCase(),
    minMinutes: minutes.length ? Math.min(...minutes) : 0,
    maxMinutes: minutes.length ? Math.max(...minutes) : 0,
  };
  const data = pageData({
    skills,
    lessons,
    sample: await optionalJson(root, 'site/data/sample.json'),
    sampleExport: await optionalJson(root, 'site/data/sample-export.json'),
    capture: await optionalJson(root, 'site/data/capture.json'),
    calibration: await optionalJson(root, 'site/data/calibration.json'),
  });
  Object.assign(vars, data.vars);
  await renderPages({ root, out, vars, slots: data.slots });
  await renderLessons({ root, out, vars, lessons, lessonText });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  await buildSite({ root, out: path.join(root, '_site') });
  process.stdout.write('site built in _site/\n');
}
