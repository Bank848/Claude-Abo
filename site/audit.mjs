// In-browser audit: paste skill names or an `audit --export` file, get an estimate. Nothing is sent:
// the catalog is fetched when the form is opened, and analysing makes no request.
import { analyze } from './src/audit-core.mjs';
import { parsePasted } from './src/parse-pasted.mjs';
import { renderReport } from './audit-view.mjs';

function mount(doc) {
  const out = doc.getElementById('report');
  const paste = doc.getElementById('paste');
  const ctx = doc.getElementById('ctx');
  const msg = doc.getElementById('form-msg');
  let loading = null;
  const catalog = () => {
    loading ??= fetch('data/catalog.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).catch(() => ({ skills: [] }));
    return loading;
  };
  out.closest('details').addEventListener('toggle', catalog, { once: true });

  async function run() {
    const known = await catalog();
    const parsed = parsePasted(paste.value, known);
    if (parsed.error) {
      msg.textContent = parsed.error;
      return;
    }
    const n = Number(ctx.value);
    const report = renderReport(doc, analyze(parsed.inventory, known, { partial: parsed.partial, contextTokens: Number.isFinite(n) && n > 0 ? n : null }), parsed);
    // A fresh node each time, so the one-off motion (see motion.css) plays again.
    report.classList.add('anim');
    out.replaceChildren(report);
    out.hidden = false;
    msg.textContent = `Report ready: ${out.querySelector('.result-head').textContent}.`;
  }

  doc.getElementById('analyze').addEventListener('click', run);
  ctx.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
}

if (typeof document !== 'undefined' && document.getElementById('report')) mount(document);
