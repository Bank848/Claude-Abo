// The site and the READMEs must not claim more than the manifest holds (issue #22): no skill has a
// test date yet and only some have known issues.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { walk } from '../src/walk.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FALSE_CLAIMS = [/last tested/i, /licen[cs]e, test date/i, /test date and known issues/i];

test('no site page or module claims test dates the manifest does not have', async () => {
  const files = (await walk(ROOT, 'site')).filter((f) => /\.(html|mjs|js)$/.test(f));
  assert.ok(files.length > 0);
  for (const f of files) {
    const text = await readFile(path.join(ROOT, f), 'utf8');
    for (const re of FALSE_CLAIMS) assert.ok(!re.test(text), `${f} matches ${re}`);
  }
});

// The same false sentence as it was worded in each translated README.
const TRANSLATED = [
  'Testdatum und bekannten', 'fecha de prueba y problemas', 'date de test et problèmes', 'テスト日、既知の問題が付いて',
  '테스트 날짜, 알려진 문제가 붙어', 'data de teste e problemas', 'дата проверки и известные проблемы', 'วันที่ทดสอบ และปัญหา', '测试日期和已知问题',
];

test('no README says every skill has a test date and known issues', async () => {
  const names = (await readdir(ROOT)).filter((n) => /^README(\..+)?\.md$/.test(n));
  assert.equal(names.length, 10);
  for (const n of names) {
    const text = await readFile(path.join(ROOT, n), 'utf8');
    for (const re of FALSE_CLAIMS) assert.ok(!re.test(text), `${n} matches ${re}`);
    for (const s of TRANSLATED) assert.ok(!text.includes(s), `${n} still says "${s}"`);
  }
});

test('the Home meta description mentions the audit', async () => {
  const html = await readFile(path.join(ROOT, 'site/index.html'), 'utf8');
  const desc = /<meta name="description" content="([^"]+)"/.exec(html);
  assert.match(desc?.[1] ?? '', /audit/i);
});
