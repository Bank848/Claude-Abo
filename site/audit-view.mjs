// The audit report as elements. The page passes `document`; tests pass the HTML serialiser from
// src/html-dom.mjs.
// Text only reaches elements through textContent, and nothing sets a style attribute (CSP).

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const MARK = { pass: ['ok', 'ok'], warn: ['warn', 'warn'], fail: ['fail', 'FAIL'], skip: ['skip', 'skip'] };
const SVG = 'http://www.w3.org/2000/svg';

function maker(doc) {
  return (tag, text, cls) => {
    const e = doc.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
}

// An SVG bar, because its width is an attribute and needs no inline style.
function bar(doc, percent) {
  const svg = doc.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'bar');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const rect = doc.createElementNS(SVG, 'rect');
  rect.setAttribute('width', `${percent}%`);
  rect.setAttribute('height', '100%');
  svg.append(rect);
  return svg;
}

function parts(report, parsed) {
  const t = report.totals;
  const skills = [`Skills (${t.skills})`, t.skillTokens];
  if (parsed.partial) return [skills];
  return [['CLAUDE.md and memory', t.claudeMdTokens], skills, ['Agents', t.agentTokens], [t.mcpServers ? `MCP servers (${t.mcpServers})` : 'MCP servers', null]];
}

// `sampleNote` is given only for the built-in sample; the report then says so before anything else.
export function renderReport(doc, report, parsed, { sampleNote = null } = {}) {
  const el = maker(doc);
  const box = el('div', null, 'report');
  if (sampleNote !== null) {
    const label = el('p', null, 'result-sample');
    label.append(el('strong', 'Synthetic sample data, not your setup.'), doc.createTextNode(` ${sampleNote}`));
    box.append(label);
  }
  const { estimate: est } = report;
  box.append(el('p', `~${fmt(est.mid)} tokens per session`, 'result-head'));
  box.append(el('p', `Likely range ${fmt(est.low)} to ${fmt(est.high)}. This is an estimate, not a measurement.`, 'result-sub'));
  if (est.contextTokens != null) {
    const diff = Math.round(((est.mid - est.contextTokens) / est.contextTokens) * 100);
    box.append(el('p', `Your /context total: ${fmt(est.contextTokens)} tokens (the estimate is ${diff >= 0 ? '+' : ''}${diff}% off).`, 'result-sub'));
  }

  const rows = parts(report, parsed);
  const max = Math.max(...rows.map((r) => r[1] ?? 0));
  const bars = el('ul', null, 'bars');
  for (const [name, tokens] of rows) {
    const li = el('li');
    const percent = tokens && max ? Math.max(1, Math.round((tokens / max) * 100)) : 0;
    li.append(el('span', name, 'bar-name'), bar(doc, percent), el('b', tokens == null ? 'not measured' : fmt(tokens)));
    bars.append(li);
  }
  box.append(bars);
  const unknown = parsed.inventory.skills.filter((s) => s.unknown).length;
  if (unknown) box.append(el('p', `${unknown} name(s) are not in the catalog and were counted at 120 tokens each.`, 'result-sub'));

  box.append(el('h3', 'What to cut first'));
  if (report.cuts.length === 0) box.append(el('p', 'Nothing obvious.', 'result-sub'));
  else {
    const ol = el('ol', null, 'cuts');
    let said = null;
    report.cuts.forEach((c, i) => {
      const li = el('li');
      li.append(el('span', `${c.kind === 'skill' ? '' : `${c.kind} `}${c.name}: ~${fmt(c.estTokens)} tokens`, i === 0 ? 'hl' : null));
      // A reason shared by neighbouring rows is written once.
      if (c.reason !== said) li.append(doc.createTextNode(`. ${c.reason[0].toUpperCase()}${c.reason.slice(1)}.`));
      said = c.reason;
      ol.append(li);
    });
    box.append(ol);
  }

  box.append(el('h3', 'Safety checklist'));
  const checks = el('ul', null, 'checks');
  for (const c of report.checks) {
    const [cls, mark] = MARK[c.status];
    const li = el('li');
    li.append(el('span', mark, `stamp st-${cls}`), el('span', `${c.title}: ${c.detail}`));
    checks.append(li);
  }
  box.append(checks);
  const probe = el('p', null, 'fine');
  probe.append(doc.createTextNode('Run '), el('code', 'audit --probe-hooks'), doc.createTextNode(' to test the hook for real. To prove a saving, compare /context before and after.'));
  box.append(probe);
  if (parsed.partial) box.append(el('p', 'A plain name list cannot show hooks or CLAUDE.md, so those checks were skipped. Run the audit command and paste its --export file for the full result.', 'fine'));
  for (const n of [...parsed.notices, ...report.notes]) box.append(el('p', n, 'fine'));
  return box;
}
