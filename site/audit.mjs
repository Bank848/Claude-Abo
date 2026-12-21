// In-browser audit: paste skill names or an `audit --export` file, get an estimate. Nothing is sent:
// the catalog and the sample are files of this site, and analysing a paste makes no other request.
import { analyze } from './src/audit-core.mjs';
import { parsePasted } from './src/parse-pasted.mjs';
import { renderReport } from './audit-view.mjs';

const same = (a, b) => a.replace(/\r\n/g, '\n').trim() === b.replace(/\r\n/g, '\n').trim();

export function mount(doc, { fetch = globalThis.fetch } = {}) {
  const out = doc.getElementById('report');
  const paste = doc.getElementById('paste');
  const ctx = doc.getElementById('ctx');
  const msg = doc.getElementById('form-msg');
  const panel = out.closest('details');
  let loading = null;
  const catalog = () => {
    loading ??= fetch('data/catalog.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).catch(() => ({ skills: [] }));
    return loading;
  };
  panel.addEventListener('toggle', catalog, { once: true });
  let sample = null; // the text of data/sample-export.json, once a sample button has been used

  // Resolves to true when a report was shown.
  async function run() {
    const known = await catalog();
    const parsed = parsePasted(paste.value, known);
    if (parsed.error) {
      msg.textContent = parsed.error;
      return false;
    }
    const n = Number(ctx.value);
    // The label depends on what is in the box now, so a reader's own paste never carries it.
    const isSample = sample !== null && same(paste.value, sample);
    const report = renderReport(doc, analyze(parsed.inventory, known, { partial: parsed.partial, contextTokens: Number.isFinite(n) && n > 0 ? n : null }), parsed, { sampleNote: isSample ? out.dataset.sampleNote : null });
    // A fresh node each time, so the one-off motion (see motion.css) plays again.
    report.classList.add('anim');
    out.replaceChildren(report);
    out.hidden = false;
    msg.textContent = `Report ready${isSample ? ' for the synthetic sample data' : ''}: ${out.querySelector('.result-head').textContent}.`;
    return true;
  }

  async function trySample() {
    panel.open = true;
    try {
      const r = await fetch('data/sample-export.json');
      if (!r.ok) throw new Error(String(r.status));
      sample = await r.text();
    } catch {
      msg.textContent = 'The sample could not be loaded. Try again, or paste your own export.';
      return;
    }
    paste.value = sample;
    ctx.value = ''; // a total typed earlier belongs to another setup
    if (!await run()) return;
    // Focus first without scrolling; the scroll then respects the room left for the sticky header.
    out.focus({ preventScroll: true });
    out.scrollIntoView({ block: 'start' });
  }

  doc.getElementById('analyze').addEventListener('click', run);
  ctx.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  for (const button of doc.querySelectorAll('[data-sample]')) button.addEventListener('click', trySample);
}

if (typeof document !== 'undefined' && document.getElementById('report')) mount(document);
