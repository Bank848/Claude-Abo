// Build-time only: the pictures on the one-page site, as HTML and SVG strings made from the real
// data. Every data string is escaped; sizes and positions are classes or SVG attributes, never
// inline styles, because the page's security policy blocks them.
import { escapeHtml as esc } from './html-dom.mjs';
import { byText } from './gen/order.mjs';
import { pointerUrl, upstreamUrl } from '../site/catalog.mjs';

const REPO = 'https://github.com/Bank848/Claude-Abo';
const fmt = (n) => Number(n).toLocaleString('en-US');

const CATEGORIES = { research: 'Research', engineering: 'Engineering', design: 'Design', marketing: 'Marketing', docs: 'Docs', meta: 'Working with Claude', security: 'Security', writing: 'Writing' };
export const categoryName = (c) => CATEGORIES[c] ?? String(c);

// ---------- hero bar ----------
export function heroBar({ report }) {
  const { claudeMdTokens: mem, skillTokens: sk } = report.totals;
  const { low, high } = report.estimate;
  const cut = report.cuts[0]?.estTokens ?? 0;
  const W = 600;
  const axis = Math.ceil(high / 200) * 200;
  const x = (v) => Number(((v / axis) * W).toFixed(3));
  const rect = (cls, from, tokens) => `<rect class="${cls}" x="${x(from)}" y="8" width="${x(tokens)}" height="30"/>`;
  const tick = (v) => `<line x1="${x(v)}" x2="${x(v)}" y1="45" y2="59"/>`;
  return `<svg class="hero-bar" viewBox="0 0 ${W} 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">`
    + `<rect class="b-track" x="0" y="8" width="${W}" height="30" rx="3"/>`
    + rect('b-mem seg', 0, mem) + rect('b-sk seg s2', mem, sk) + rect('b-cut', mem + sk - cut, cut)
    + `<g class="range"><line x1="${x(low)}" x2="${x(high)}" y1="52" y2="52"/>${tick(low)}${tick(high)}</g></svg>`;
}

// ---------- skill map, cards and list ----------
const EDGES = [60, 100, 150, 220, 320];
// 0 is a linked skill (size not counted); 1 to 6 get bigger squares.
export const sizeBucket = (tokens) => (tokens == null ? 0 : 1 + EDGES.filter((e) => tokens >= e).length);

function byCategory(skills) {
  const groups = new Map();
  for (const s of skills) groups.set(s.category, [...(groups.get(s.category) ?? []), s]);
  return [...groups].map(([category, list]) => ({
    category,
    list: list.sort((a, b) => (b.descTokens ?? -1) - (a.descTokens ?? -1) || byText(a.name, b.name)),
    tokens: list.reduce((n, s) => n + (s.descTokens ?? 0), 0),
  })).sort((a, b) => b.tokens - a.tokens);
}

function tile(s) {
  const issues = s.knownIssues?.length > 0;
  const size = s.descTokens == null ? 'linked upstream, size not counted' : `about ${s.descTokens} tokens`;
  const cls = `tile sz${sizeBucket(s.descTokens)}${s.status === 'pointer' ? ' ptr' : ''}${issues ? ' iss' : ''}`;
  return `<a class="${cls}" href="#s-${esc(s.name)}" data-name="${esc(s.name)}" aria-label="${esc(`${s.name}, ${size}${issues ? ', has known issues' : ''}`)}"><span class="tip" aria-hidden="true">${esc(s.name)}</span></a>`;
}

export function skillTiles(skills) {
  return byCategory(skills).map(({ category, list, tokens }) => `<div class="cat" role="group" aria-label="${esc(categoryName(category))}">`
    + `<p class="cat-h"><span>${esc(categoryName(category))}</span> <span class="cat-n">${list.length} skills, ~${fmt(tokens)} tokens</span></p>`
    + `<div class="tiles">${list.map(tile).join('')}</div></div>`).join('\n');
}

const STATUS = { experimental: 'Experimental', pointer: 'Linked upstream', 'workflow-specific': 'Workflow-specific' };
const licence = (s) => (!s.license?.spdx || s.license.spdx === 'NOASSERTION' ? 'unclear' : s.license.spdx);
const outLink = (url, text) => `<a href="${esc(url)}" rel="noopener noreferrer">${esc(text)}</a>`;

function sourceLink(s) {
  if (s.status === 'pointer') {
    const url = pointerUrl(s) ?? upstreamUrl(s);
    return url ? outLink(url, 'Upstream source') : '';
  }
  return s.path ? outLink(`${REPO}/tree/main/${s.path}`, 'Source in this repo') : '';
}

// The card carries the summary too: search reads it from here, so the page fetches nothing.
function card(s) {
  const issues = s.knownIssues ?? [];
  const from = s.status !== 'pointer' && upstreamUrl(s) ? `<dt>From</dt><dd>${outLink(upstreamUrl(s), s.upstream)}</dd>` : '';
  const rows = [
    ['Group', categoryName(s.category)],
    ['Size', s.descTokens == null ? 'not counted (linked)' : `~${s.descTokens} tokens`],
    ['Status', STATUS[s.status] ?? s.status],
    ['Licence', licence(s)],
    ['Tested', s.tested?.date ?? 'no date'],
  ].map(([k, v]) => `<dt>${k}</dt><dd>${esc(v ?? '')}</dd>`).join('');
  return `<article class="card" id="s-${esc(s.name)}" tabindex="-1" data-name="${esc(s.name)}" data-category="${esc(s.category ?? '')}"><h3>${esc(s.name)}</h3><p class="sum">${esc(s.summary ?? '')}</p><dl>${rows}${from}</dl>`
    + (issues.length ? `<p class="iss-h">Known issues</p><ul>${issues.map((k) => `<li>${esc(k)}</li>`).join('')}</ul>` : '')
    + `${sourceLink(s)}</article>`;
}
export const skillCards = (skills) => skills.map(card).join('\n');

export function skillList(skills) {
  const rows = byCategory(skills).flatMap((g) => g.list).map((s) => `<tr><th scope="row"><a href="#s-${esc(s.name)}">${esc(s.name)}</a></th><td>${esc(categoryName(s.category))}</td><td class="num">${s.descTokens ?? 'linked'}</td><td>${esc(licence(s))}</td></tr>`);
  return `<table><thead><tr><th scope="col">Skill</th><th scope="col">Group</th><th scope="col" class="num">Tokens</th><th scope="col">Licence</th></tr></thead><tbody>${rows.join('\n')}</tbody></table>`;
}

// Three real listing lines, as Claude sees them at the start of a session, for the picture of how a
// skill gets picked. The first is the one the example request in lesson 1 fits.
const EXAMPLES = ['english-writing-anti-ai-tell', 'skillify', 'unstuck'];

export function pickListing(skills) {
  const chosen = EXAMPLES.map((n) => skills.find((s) => s.name === n)).filter(Boolean);
  if (!chosen.length) return '';
  const rows = chosen.map((s, i) => `<li${i === 0 ? ' class="fit"' : ''}><code>${esc(s.name)}</code> <span>${esc(s.summary ?? '')}</span> <b>~${s.descTokens} tokens</b></li>`);
  return `<ul class="listing">${rows.join('')}<li><span>and ${skills.length - chosen.length} more</span></li></ul>`;
}

// ---------- lessons ----------
const GLYPHS = [
  '<circle cx="12" cy="12" r="6"/><path d="M16.5 16.5 22 22M9 12h6"/>',
  '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h5"/>',
  '<path d="M4 20v-4M10 20v-8M16 20V8M22 20V4"/>',
  '<path d="M13 3 5 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9.5 12.5 2.5 2.5 4.5-5"/>',
  '<ellipse cx="13" cy="7" rx="7" ry="3"/><path d="M6 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M6 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  '<path d="M10 6h11M10 13h11M10 20h11"/><path d="m3 6 1.5 1.5L7 5M3 13l1.5 1.5L7 12"/><circle cx="5" cy="20" r="1.6"/>',
];

// The class m<minutes> sets how long each stretch of the track is (see page.css).
export function lessonTrack(lessons) {
  return lessons.map((l, i) => `<li class="stop m${Number(l.minutes) || 0}" id="learn/${esc(l.id)}" data-lesson="${esc(l.id)}"><a href="learn/${esc(l.id)}.html">`
    + `<svg class="gl" viewBox="0 0 26 24" aria-hidden="true" focusable="false">${GLYPHS[i % GLYPHS.length]}</svg>`
    + `<span class="no">${i + 1}</span><span class="tt">${esc(l.title)}</span><span class="mn">${Number(l.minutes) || 0} min</span></a></li>`).join('\n');
}

// ---------- about ----------
export const waffle = (parts) => `<div class="waffle" aria-hidden="true">${parts.map(([n, cls]) => (cls ? `<i class="${esc(cls)}"></i>` : '<i></i>').repeat(n)).join('')}</div>`;

const offBy = (r) => Math.round(((r.context - r.estimate) / r.context) * 100);

export function accuracyRows(rows) {
  return rows.map((r) => {
    const d = offBy(r);
    return `<div class="acc-row"><span class="acc-l">${esc(r.setup)} <span class="faint">(${fmt(r.skills)} skills)</span></span>`
      + `<span class="acc-t" aria-hidden="true"><i class="acc-d d${Math.min(10, Math.max(0, d))}"></i></span>`
      + `<span class="acc-v">${Math.abs(d)}% ${d < 0 ? 'high' : 'low'}</span></div>`;
  }).join('\n');
}

export function accuracyRange(rows) {
  const off = rows.map((r) => Math.abs(offBy(r)));
  return `${Math.min(...off)} to ${Math.max(...off)}%`;
}

export function calibrationTable(rows) {
  const body = rows.map((r) => `<tr><th scope="row">${esc(r.setup)}, ${fmt(r.skills)} skills</th><td class="num">${fmt(r.estimate)}</td><td class="num">${fmt(r.context)}</td></tr>`).join('');
  return `<table><thead><tr><th scope="col">Setup</th><th scope="col" class="num">Estimate</th><th scope="col" class="num">/context</th></tr></thead><tbody>${body}</tbody></table>`;
}

// ---------- terminal ----------
// The lines the three numbered marks on the terminal picture point at: size, the first three
// things to cut, and the safety checklist. Lines the terminal wrapped are joined again.
export function terminalExcerpt(output) {
  const find = (start) => {
    const at = output.findIndex((l) => l.startsWith(start));
    if (at < 0) throw new Error(`sample output has no "${start}" line`);
    return at;
  };
  const block = (start, item, limit) => {
    const at = find(start);
    const lines = [];
    for (let i = at + 1; i < output.length && output[i].trim(); i++) {
      if (item.test(output[i])) {
        if (lines.length === limit) break;
        lines.push(output[i].trim());
      } else if (lines.length) lines[lines.length - 1] += ` ${output[i].trim()}`;
    }
    return [output[at], ...lines];
  };
  const size = find('Estimated fixed context');
  return [
    [output[size], output[size + 1].trim()],
    block('What to cut first', /^\s+-\s/, 3),
    block('Safety checklist', /^\s+\[\w+\]/, Infinity),
  ];
}

export function terminalText(output) {
  const items = terminalExcerpt(output).map((lines, i) => `<li><span class="mark-n" aria-hidden="true">${i + 1}</span><pre>${esc(lines.map((l) => l.replace(/ {2,}/g, ' ').trim()).join('\n'))}</pre></li>`);
  return `<ol class="term-text">${items.join('\n')}</ol>`;
}

export function terminalAlt({ report }) {
  const { totals, estimate, cuts, checks } = report;
  const hook = checks.find((c) => c.id === 'git-hook');
  const other = checks.filter((c) => c !== hook);
  const warned = other.filter((c) => c.status !== 'pass');
  return `Terminal output of the audit on the synthetic demo setup: about ${fmt(totals.fixedTokens)} tokens per session, likely ${fmt(estimate.low)} to ${fmt(estimate.high)}, an estimate and not a measurement. `
    + `CLAUDE.md and memory ${fmt(totals.claudeMdTokens)}, skills ${fmt(totals.skillTokens)}. What to cut first starts with ${cuts[0].name} at about ${cuts[0].estTokens} tokens. `
    + `Safety checklist: ${hook.title.toLowerCase()}, ${hook.detail}; ${warned.map((c) => `warning, ${c.title.toLowerCase()}: ${c.detail}`).join('; ') || 'no warnings'}; ${other.length - warned.length} other checks pass.`;
}
