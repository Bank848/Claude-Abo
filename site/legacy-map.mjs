// Old one-page anchors (README links, bookmarks) mapped to the pages that replaced them.
// The build turns this function into legacy-hash.js, so it must not use anything outside itself.
export function legacyTarget(hash, lessonIds) {
  const pages = ['audit', 'catalog', 'learn', 'about'];
  const h = String(hash || '').slice(1);
  if (pages.includes(h)) return (h === 'catalog' ? 'skills' : h) + '.html';
  const m = /^learn\/([\w-]+)$/.exec(h);
  return m && lessonIds.includes(m[1]) ? 'learn/' + m[1] + '.html' : null;
}
