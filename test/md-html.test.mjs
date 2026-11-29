import { test } from 'node:test';
import assert from 'node:assert/strict';
import { markdownToHtml } from '../src/md-html.mjs';

test('script and img markup renders as visible text, no element is created from it', () => {
  const html = markdownToHtml('Hello <script>alert(1)</script> and <img src=x onerror=alert(1)>\n\n```\n<script>x</script>\n```\n\n- <b>one</b>\n\n## <i>two</i>\n\n`<u>` **<s>**\n');
  assert.ok(!/<(script|img|b|i|u|s)[\s>]/.test(html), html);
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});
test('javascript: links become plain text, https links keep an href, quotes cannot leave the attribute', () => {
  const html = markdownToHtml('[bad](javascript:alert(1)) and [ok](https://example.com/x) and [q](https://e.com/"onmouseover="x)');
  assert.ok(!html.includes('javascript:'));
  assert.ok(html.includes('bad'));
  assert.match(html, /<a href="https:\/\/example\.com\/x" rel="noopener noreferrer">ok<\/a>/);
  assert.ok(!/"onmouseover="/.test(html));
});
test('the leading title is dropped and body headings start at h2', () => {
  const html = markdownToHtml('---\ntitle: T\n---\n\n# Title\n\n## Why\n\ntext\n\n### More\n\n# Late\n');
  assert.ok(!html.includes('Title'));
  assert.match(html, /<h2>Why<\/h2>/);
  assert.match(html, /<h3>More<\/h3>/);
  assert.match(html, /<h2>Late<\/h2>/);
  assert.ok(!html.includes('<h1'));
});
