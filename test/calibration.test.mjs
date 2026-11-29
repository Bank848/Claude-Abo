// Pins the estimate to figures read from /context on the synthetic setups (docs/audit-method.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectInventory } from '../src/inventory-node.mjs';
import { analyze, ESTIMATE_ERROR } from '../src/audit-core.mjs';

const script = fileURLToPath(new URL('../scripts/gen-calibration.mjs', import.meta.url));
const MEASURED = { small: 856 + 760, medium: 3400 + 4780 };

for (const [size, real] of Object.entries(MEASURED)) {
  test(`the ${size} setup lands inside the published range`, async () => {
    const base = mkdtempSync(path.join(tmpdir(), 'abo-cal-'));
    const config = path.join(base, 'config');
    const cwd = path.join(base, 'empty');
    mkdirSync(cwd);
    execFileSync(process.execPath, [script, config, size]);
    const { estimate } = analyze(await collectInventory({ home: base, cwd, env: { CLAUDE_CONFIG_DIR: config } }));
    assert.equal(estimate.listingCapApplied, false);
    assert.ok(real >= estimate.low && real <= estimate.high, `${real} not in ${estimate.low}..${estimate.high}`);
    assert.ok(ESTIMATE_ERROR.high < 0.25);
  });
}

test('site/data/calibration.json says what the table in docs/audit-method.md says', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const data = JSON.parse(read('site/data/calibration.json'));
  const section = /^## Calibration\n([\s\S]*?)(?=^## )/m.exec(read('docs/audit-method.md'))[1];
  assert.ok(section.includes(`Measured on ${data.date} with Claude Code ${data.version}`));
  const rows = section.split('\n').map((l) => l.split('|').slice(1, -1).map((c) => c.trim())).filter((c) => c.length === 5 && /^\d[\d,]*$/.test(c[1]));
  const num = (v) => Number(v.replace(/,/g, ''));
  assert.deepEqual(data.rows, rows.map(([setup, skills, estimate, context]) => ({ setup, skills: num(skills), estimate: num(estimate), context: num(context) })));
  assert.equal(data.rows.length, 3);
});
