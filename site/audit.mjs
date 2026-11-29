// In-browser audit: paste skill names or an `audit --export` file, get an estimate. Nothing leaves the
// browser: the catalog is fetched when the page opens, and analysing makes no request.
import { analyze } from './src/audit-core.mjs';
import { parsePasted } from './src/parse-pasted.mjs';
import { renderReport } from './audit-view.mjs';

function mount(doc) {
  const out = doc.getElementById('sample');
  const paste = doc.getElementById('paste');
  const ctx = doc.getElementById('ctx');
  const msg = doc.getElementById('form-msg');
  const prerendered = out.firstElementChild.cloneNode(true);
  const catalog = fetch('data/catalog.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).catch(() => ({ skills: [] }));

  // A fresh node each time, so the one-off motion (see motion.css) plays again.
  function show(report) {
    report.classList.add('anim');
    out.replaceChildren(report);
  }
  const showSample = () => show(prerendered.cloneNode(true));

  async function run() {
    const parsed = parsePasted(paste.value, await catalog);
    if (parsed.error) {
      msg.textContent = `${parsed.error} Or use the sample data.`;
      return;
    }
    const n = Number(ctx.value);
    const report = analyze(parsed.inventory, await catalog, { partial: parsed.partial, contextTokens: Number.isFinite(n) && n > 0 ? n : null });
    show(renderReport(doc, report, parsed));
    msg.textContent = `Report ready: ${out.querySelector('.result-head').textContent}.`;
  }

  doc.getElementById('analyze').addEventListener('click', run);
  ctx.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  doc.getElementById('use-sample').addEventListener('click', () => {
    paste.value = '';
    showSample();
    msg.textContent = 'Showing the sample report.';
  });
  if (location.hash === '#sample') showSample();
  window.addEventListener('hashchange', () => { if (location.hash === '#sample') showSample(); });
}

mount(document);
