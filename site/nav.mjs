// Marks the header link of the section being read.
function mount(doc) {
  const links = new Map();
  for (const a of doc.querySelectorAll('.top nav a')) {
    const section = a.getAttribute('href').startsWith('#') && doc.querySelector(a.getAttribute('href'));
    if (section) links.set(section, a);
  }
  const seen = new Set();
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) seen[e.isIntersecting ? 'add' : 'delete'](e.target);
    for (const [section, a] of links) {
      if (seen.has(section)) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  for (const section of links.keys()) observer.observe(section);
}

if (typeof document !== 'undefined' && 'IntersectionObserver' in globalThis) mount(document);
