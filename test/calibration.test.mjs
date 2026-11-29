// Pins the estimate to figures read from /context on the synthetic setups (docs/audit-method.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync } from 'node:fs';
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
