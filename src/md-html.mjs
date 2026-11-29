// Lesson Markdown to HTML at build time. Text only reaches elements through textContent and the
// serialiser escapes it, so markup in a lesson shows up as visible text. Links go through mini-md's
// safeHref. The page supplies the h1, so the leading title is dropped and body headings start at h2.
import { parseMarkdown } from './mini-md.mjs';
import { htmlDocument as doc, toHTML } from './html-dom.mjs';

function make(tag, text) {
  const e = doc.createElement(tag);
  if (text != null) e.textContent = text;
  return e;
}

function inline(items) {
  return items.map((it) => {
    if (it.t === 'code') return make('code', it.text);
    if (it.t === 'bold') return make('strong', it.text);
    if (it.t === 'link') {
      const a = make('a', it.text);
      a.href = it.href;
      a.rel = 'noopener noreferrer';
      return a;
    }
    return doc.createTextNode(it.text);
  });
}

function filled(tag, items) {
  const e = make(tag);
  e.append(...inline(items));
  return e;
}

function block(b) {
  if (b.type === 'heading') return make(`h${Math.min(6, Math.max(2, b.level))}`, b.text);
  if (b.type === 'para') return filled('p', b.inline);
  if (b.type === 'code') {
    const pre = make('pre');
    pre.append(make('code', b.text));
    return pre;
  }
  const list = make(b.ordered ? 'ol' : 'ul');
  for (const item of b.items) list.append(filled('li', item));
  return list;
}

export function markdownToHtml(md) {
  const blocks = parseMarkdown(md);
  if (blocks[0]?.type === 'heading' && blocks[0].level === 1) blocks.shift();
  return blocks.map((b) => toHTML(block(b))).join('\n');
}
