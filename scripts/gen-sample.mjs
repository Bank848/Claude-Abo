// Writes site/data/sample.json (what `audit --probe-hooks` prints on the synthetic setup made by
// assets/demo/make-demo-home.mjs, plus the same run's --json report) and sample-export.json (what
// --export writes for it). HOME, USERPROFILE, --home and
// --cwd all point into a temp folder and CLAUDE_CONFIG_DIR is removed: the real home folder is
// never read, and the only hook the probe runs is the demo's own guard.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COMMAND = 'npx github:Bank848/Claude-Abo audit --probe-hooks';

export const outputHash = (lines) => createHash('sha256').update(lines.join('\n')).digest('hex');

// Runs `use` with an audit function bound to a fresh synthetic home, then deletes that home.
async function onDemoHome(use) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'abo-sample-'));
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.CLAUDE_CONFIG_DIR;
  const audit = (...extra) => {
    const run = spawnSync(process.execPath, [path.join(ROOT, 'bin/claude-abo.mjs'), 'audit', '--home', home, '--cwd', path.join(home, 'project'), '--probe-hooks', ...extra], { env, encoding: 'utf8' });
    if (run.status !== 0) throw new Error(`audit failed: ${run.stderr}`);
    return run;
  };
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'assets/demo/make-demo-home.mjs'), home], { stdio: 'ignore', env });
    return await use(audit, home);
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

export const genSample = () => onDemoHome((audit, home) => {
  const printed = audit();
  const report = JSON.parse(audit('--json').stdout);
  // The probe lists the hook it is about to run, which holds the temp path: shorten it.
  const output = (printed.stderr + printed.stdout).replace(/\r\n/g, '\n').trimEnd().split('\n')
    .map((line) => line.split(home).map((part, i) => (i ? part.replaceAll(path.sep, '/') : part)).join('<demo home>'));
  return `${JSON.stringify({ command: COMMAND, report, output }, null, 2)}\n`;
});

// The file `audit --export` writes for the same setup: what "Try with sample data" pastes.
export const genSampleExport = () => onDemoHome(async (audit, home) => {
  const file = path.join(home, 'export.json');
  audit('--export', file);
  return readFile(file, 'utf8');
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await mkdir(path.join(ROOT, 'site/data'), { recursive: true });
  await writeFile(path.join(ROOT, 'site/data/sample.json'), await genSample());
  await writeFile(path.join(ROOT, 'site/data/sample-export.json'), await genSampleExport());
  process.stdout.write('wrote site/data/sample.json and sample-export.json\n');
}
