// The skill table. The build renders the rows with renderRows, so the page has all of them at first
// paint and without JavaScript; in the browser this file adds the filters and the row details.
// Every manifest string reaches the DOM through textContent only.

const REPO = /^[\w.-]+\/[\w.-]+$/;

export function filterSkills(skills, { q = '', category = '', status = '', license = '', bundled = false } = {}) {
  const needle = q.trim().toLowerCase();
  return skills.filter((s) => {
    if (needle && !`${s.name} ${s.summary ?? ''}`.toLowerCase().includes(needle)) return false;
    if (category && s.category !== category) return false;
    if (status && s.status !== status) return false;
    if (license && s.license?.spdx !== license) return false;
    if (bundled && s.status === 'pointer') return false;
    return true;
  });
}

export function sortSkills(skills, key = 'name') {
  const out = [...skills];
  if (key === 'descTokens') out.sort((a, b) => (b.descTokens ?? -1) - (a.descTokens ?? -1) || a.name.localeCompare(b.name));
  else out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

// Links are built only from a validated owner/repo; a pointer URL must sit under that repo.
export function upstreamUrl(s) {
  return typeof s.upstream === 'string' && REPO.test(s.upstream) ? `https://github.com/${s.upstream}` : null;
}
export function pointerUrl(s) {
  const base = upstreamUrl(s);
  const u = s.pointer?.url;
  return base && typeof u === 'string' && u.startsWith(`${base}/`) ? u : null;
}

export function legendFacts(skills) {
  const count = (f) => skills.filter(f).length;
  const pointers = count((s) => s.status === 'pointer');
  return {
    total: skills.length,
    tested: count((s) => s.tested?.date),
    experimental: count((s) => s.status === 'experimental'),
    issues: count((s) => s.knownIssues?.length),
    bundled: skills.length - pointers,
    pointers,
  };
}
export function legendLines(f) {
  const tested = f.tested === 0 ? `no skill has a test date yet (0 of ${f.total}).` : `${f.tested} of ${f.total} skills have a test date.`;
  return [
    `Read this once: ${tested} ${f.experimental} are marked experimental, so the table only labels the other ${f.total - f.experimental}.`,
    `${f.issues} skills have known issues. Open a row to read them before you copy the skill.`,
  ];
}

// "experimental" is the normal case and gets no label; the legend says so.
export function noteLabels(s) {
  const notes = [];
  if (s.status === 'pointer') notes.push({ kind: 'link', text: 'link only', cls: 'label' });
  else if (s.status && s.status !== 'experimental') notes.push({ kind: 'status', text: s.status, cls: 'label ws' });
  const n = s.knownIssues?.length ?? 0;
  if (n) notes.push({ kind: 'issue', text: `${n} known issue${n > 1 ? 's' : ''}`, cls: 'issue' });
  return notes;
}

function maker(doc) {
  return (tag, text, cls) => {
    const e = doc.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
}
function link(el, href, text, cls) {
  const a = el('a', text, cls);
  a.href = href;
  a.rel = 'noopener noreferrer';
  return a;
}

export function renderRows(doc, skills) {
  const el = maker(doc);
  return sortSkills(skills).map((s) => {
    const row = el('tr');
    row.setAttribute('data-name', s.name);
    const name = el('td');
    name.append(el('span', s.name, 'cat-name'));
    const notes = el('td');
    noteLabels(s).forEach((n, i) => {
      if (i) notes.append(doc.createTextNode(' '));
      const url = n.kind === 'link' ? pointerUrl(s) ?? upstreamUrl(s) : null;
      notes.append(url ? link(el, url, n.text, n.cls) : el('span', n.text, n.cls));
    });
    row.append(name, el('td', s.summary ?? '', 'c-sum'), el('td', s.category ?? '', 'c-cat'), el('td', s.license?.spdx ?? 'unknown', 'c-lic'),
      notes, el('td', s.descTokens == null ? 'n/a' : `~${s.descTokens}`, 'num'));
    return row;
  });
}

export function renderDetail(doc, s) {
  const el = maker(doc);
  const box = el('div', null, 'detail');
  const dl = el('dl');
  const add = (k, ...v) => {
    const dd = el('dd');
    dd.append(...v.map((x) => (typeof x === 'string' ? doc.createTextNode(x) : x)));
    dl.append(el('dt', k), dd);
  };
  add('Summary', s.summary ?? '');
  add('Category', s.category ?? '');
  add('Licence', s.license?.spdx ?? 'unknown');
  add('Origin', s.origin ?? 'unknown');
  add('Tested', s.tested?.date ?? 'not yet');
  const up = upstreamUrl(s);
  if (up) add('Upstream', link(el, up, s.upstream), s.source?.commit ? ` at ${String(s.source.commit).slice(0, 12)}` : '');
  add('Known issues', s.knownIssues?.length ? s.knownIssues.join('; ') : 'none recorded');
  add('Security scan', s.security?.scanned ? `${s.security.scanner}, ${s.security.scanned}, ${s.security.errors} error(s)${s.security.reviewed ? ', reviewed by hand' : ', not reviewed by hand'}` : 'not scanned (not bundled)');
  add('Licence checked', s.license?.checked ?? 'unknown');
  if (s.status === 'pointer') {
    add('Not bundled', 'Install from upstream: ', el('code', s.pointer?.install ?? 'see the upstream repo'));
    const url = pointerUrl(s);
    if (url) add('Upstream folder', link(el, url, 'Upstream skill folder'));
    if (s.pointer?.note) add('Note', s.pointer.note);
  }
  box.append(dl);
  return box;
}

async function mount(doc) {
  const body = doc.getElementById('cat-body');
  const res = await fetch('data/catalog.json');
  if (!res.ok) return;
  const { skills = [] } = await res.json();
  const q = doc.getElementById('cat-q');
  const category = doc.getElementById('cat-c');
  const count = doc.getElementById('cat-count');
  const heads = [...body.closest('table').querySelectorAll('thead th')];
  const rows = new Map([...body.rows].map((r) => [r.getAttribute('data-name'), r]));
  const open = new Map(); // name -> { row, button }
  // Narrow screens hide columns, so the detail cell spans only the ones that are visible.
  const span = () => heads.filter((th) => getComputedStyle(th).display !== 'none').length;

  function close(name) {
    const o = open.get(name);
    if (!o) return;
    o.row.remove();
    o.button.setAttribute('aria-expanded', 'false');
    open.delete(name);
  }
  for (const s of skills) {
    const row = rows.get(s.name);
    if (!row) continue;
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'cat-toggle';
    button.textContent = s.name;
    button.setAttribute('aria-expanded', 'false');
    row.cells[0].replaceChildren(button);
    button.addEventListener('click', () => {
      if (open.has(s.name)) { close(s.name); return; }
      const extra = doc.createElement('tr');
      const cell = extra.insertCell();
      cell.colSpan = span();
      cell.append(renderDetail(doc, s));
      row.after(extra);
      button.setAttribute('aria-expanded', 'true');
      open.set(s.name, { row: extra, button });
    });
  }
  window.addEventListener('resize', () => { for (const o of open.values()) o.row.cells[0].colSpan = span(); });

  function render() {
    const hits = new Set(filterSkills(skills, { q: q.value, category: category.value }).map((s) => s.name));
    for (const [name, row] of rows) {
      row.hidden = !hits.has(name);
      if (row.hidden) close(name);
    }
    count.textContent = `Showing ${hits.size} of ${rows.size} skills${hits.size ? '' : '. Try another word or category.'}`;
  }
  q.addEventListener('input', render);
  category.addEventListener('input', render);
  if (q.value || category.value) render(); // the browser may restore values on Back
}

if (typeof document !== 'undefined' && document.getElementById('cat-body')) mount(document);
