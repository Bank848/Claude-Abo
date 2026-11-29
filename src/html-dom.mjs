// A very small stand-in for `document` that serialises to HTML, so the build can pre-render with the
// same functions the page runs in the browser. Every text and attribute value is escaped here.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ESC[c]);

const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'source']);
const NAME = /^[a-z][a-z0-9-]*$/i;

class TextNode {
  constructor(text) { this.text = String(text); }
  get textContent() { return this.text; }
  toHTML() { return escapeHtml(this.text); }
}

class ElementNode {
  constructor(tag) {
    if (!NAME.test(tag)) throw new Error('bad tag name');
    this.tagName = tag;
    this.attrs = new Map();
    this.childNodes = [];
  }
  setAttribute(name, value) {
    // style and on* attributes would be blocked by the site's CSP.
    if (!NAME.test(name) || /^on|^style$/i.test(name)) throw new Error(`attribute ${name} is not allowed`);
    this.attrs.set(name, String(value));
  }
  append(...nodes) { for (const n of nodes) this.childNodes.push(typeof n === 'string' ? new TextNode(n) : n); }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(v) { this.childNodes = [new TextNode(v)]; }
  set className(v) { this.setAttribute('class', v); }
  set href(v) { this.setAttribute('href', v); }
  set rel(v) { this.setAttribute('rel', v); }
  set type(v) { this.setAttribute('type', v); }
  toHTML() {
    const attrs = [...this.attrs].map(([k, v]) => ` ${k}="${escapeHtml(v)}"`).join('');
    const open = `<${this.tagName}${attrs}>`;
    return VOID.has(this.tagName) ? open : `${open}${this.childNodes.map((c) => c.toHTML()).join('')}</${this.tagName}>`;
  }
}

export const htmlDocument = {
  createElement: (tag) => new ElementNode(tag),
  createElementNS: (_ns, tag) => new ElementNode(tag),
  createTextNode: (text) => new TextNode(text),
};

export const toHTML = (...nodes) => nodes.map((n) => n.toHTML()).join('\n');
