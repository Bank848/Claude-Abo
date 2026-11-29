// The skill map. The build puts every square, detail card and list row in the page, so without
// JavaScript a square is a plain link to its card. In the browser this file adds the search and
// opens cards in place. Everything it reads is already in the page, and it writes text only
// through textContent.

const REPO = /^[\w.-]+\/[\w.-]+$/;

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
    issues: count((s) => s.knownIssues?.length),
    bundled: skills.length - pointers,
    pointers,
  };
}

// The search scores word overlap against each skill's name and one-line summary.
// It is NOT how Claude chooses a skill.
const STOP = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'make', 'want', 'done', 'what', 'you', 'your', 'how', 'are', 'has', 'not', 'but', 'can', 'get', 'out', 'please']);
const words = (s) => String(s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));

// Every match, best first; ties keep the order given.
export function scoreSkills(query, skills) {
  const q = [...new Set(words(query))];
  if (!q.length) return [];
  const scored = [];
  (skills ?? []).forEach((s, i) => {
    const toks = words(`${s.name} ${s.summary ?? ''}`);
    const score = q.filter((w) => toks.some((t) => t === w || (w.length >= 4 && t.startsWith(w)))).length;
    if (score > 0) scored.push({ s, score, i });
  });
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return scored.map((x) => x.s);
}

function mount(doc) {
  const section = doc.getElementById('catalog');
  const map = doc.getElementById('map');
  const panel = doc.getElementById('panel');
  const finder = doc.getElementById('finder');
  const input = doc.getElementById('q');
  const live = doc.getElementById('q-live');
  const picks = doc.getElementById('picks');
  const tiles = new Map([...map.querySelectorAll('.tile')].map((t) => [t.dataset.name, t]));
  const cards = new Map([...panel.querySelectorAll('.card')].map((c) => [c.dataset.name, c]));
  const skills = [...cards.values()].map((c) => ({ name: c.dataset.name, summary: c.querySelector('.sum').textContent }));
  const wide = window.matchMedia('(min-width: 52.01rem)');
  let current = null;

  panel.classList.add('js');
  finder.hidden = false;

  function select(name, focus) {
    const card = cards.get(name);
    if (!card) return;
    if (current) {
      cards.get(current).classList.remove('show');
      tiles.get(current)?.classList.remove('sel');
      tiles.get(current)?.removeAttribute('aria-current');
    }
    current = name;
    card.classList.add('show');
    tiles.get(name)?.classList.add('sel');
    tiles.get(name)?.setAttribute('aria-current', 'true');
    // Beside the map the card is already in view; under it, focusing scrolls down to the card.
    if (!focus) return;
    card.focus({ preventScroll: wide.matches });
    // A search result is picked above the map, where the panel may still be half below the screen.
    if (wide.matches) card.scrollIntoView({ block: 'nearest' });
  }

  section.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#s-"]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const name = link.getAttribute('href').slice(3);
    history.replaceState(null, '', `#s-${name}`);
    select(name, true);
  });
  // Escape in a card goes back to its square.
  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) tiles.get(current)?.focus();
  });
  const fromHash = () => { if (location.hash.startsWith('#s-')) select(location.hash.slice(3), false); };
  window.addEventListener('hashchange', fromHash);
  fromHash();

  function search() {
    const query = input.value.trim();
    const hits = scoreSkills(query, skills);
    const names = new Set(hits.map((s) => s.name));
    map.classList.toggle('q', hits.length > 0);
    for (const [name, tile] of tiles) tile.classList.toggle('hit', names.has(name));
    picks.replaceChildren(...hits.slice(0, 5).map((s) => {
      const li = doc.createElement('li');
      const button = doc.createElement('button');
      button.type = 'button';
      button.textContent = s.name;
      button.addEventListener('click', () => select(s.name, true));
      li.append(button);
      return li;
    }));
    if (!query) live.textContent = '';
    else if (!hits.length) live.textContent = 'No match. Try other words.';
    else live.textContent = `${hits.length} ${hits.length === 1 ? 'skill matches' : 'skills match'}.`;
  }
  let timer = null;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(search, 120);
  });
  if (input.value) search(); // the browser may restore the value on Back
}

if (typeof document !== 'undefined' && document.getElementById('map')) mount(document);
