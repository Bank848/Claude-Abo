// The picker: a rough illustration of matching a request to one-line skill descriptions.
// It scores word overlap against the manifest summaries. It is NOT how Claude chooses a skill.

const STOP = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'make', 'want', 'done', 'what', 'you', 'your', 'how', 'are', 'has', 'not', 'but', 'can', 'get', 'out', 'please']);

export const EXAMPLE = 'Make my English draft stop reading as AI-written';

const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));

export function rank(query, skills, limit = 5) {
  const q = [...new Set(words(query))];
  if (!q.length) return [];
  const scored = [];
  (skills ?? []).forEach((s, i) => {
    const toks = words(`${s.name} ${s.summary ?? ''}`);
    const score = q.filter((w) => toks.some((t) => t === w || (w.length >= 4 && t.startsWith(w)))).length;
    if (score > 0) scored.push({ s, score, i });
  });
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return scored.slice(0, limit).map((x) => x.s);
}

// The skills the picker chooses from, the same in the build and in the browser.
export const pickable = (skills) => (skills ?? []).filter((s) => s.status !== 'deprecated');

export function headingFor(query, hits) {
  if (!query.trim()) return 'Closest descriptions to the example request';
  return hits.length ? `Closest descriptions to your request (${hits.length})` : 'No close match';
}

export function renderPick(doc, hits) {
  if (!hits.length) {
    const li = doc.createElement('li');
    li.textContent = 'Try words that describe what the skill does.';
    return [li];
  }
  return hits.map((s, i) => {
    const li = doc.createElement('li');
    if (i === 0) li.setAttribute('aria-current', 'true');
    const name = doc.createElement('b');
    name.textContent = s.name;
    const text = doc.createElement('span');
    text.className = i === 0 ? 't hl' : 't';
    text.textContent = s.summary ?? '';
    li.append(name, doc.createTextNode(' '), text);
    return li;
  });
}

async function mount(doc) {
  const input = doc.getElementById('pick-q');
  const list = doc.getElementById('pick-list');
  const head = doc.getElementById('pick-head');
  const live = doc.getElementById('pick-live');
  const start = [...list.children].map((li) => li.cloneNode(true));
  const res = await fetch('data/catalog.json');
  if (!res.ok) return;
  const skills = pickable((await res.json()).skills);
  let timer = null;
  function show() {
    const q = input.value.trim();
    const hits = rank(q, skills);
    head.textContent = headingFor(q, hits);
    if (!q) {
      list.replaceChildren(...start.map((li) => li.cloneNode(true)));
      live.textContent = '';
      return;
    }
    const items = renderPick(doc, hits);
    if (hits.length) items[0].lastChild.classList.add('sweep');
    list.replaceChildren(...items);
    live.textContent = hits.length ? `Best match: ${hits[0].name}` : 'No close match';
  }
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(show, 120);
  });
  if (input.value) show(); // the browser may restore the value on Back
}

if (typeof document !== 'undefined' && document.getElementById('pick-q')) mount(document);
