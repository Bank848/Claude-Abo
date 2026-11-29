// Writes site/data/sample-export.json, the audit's sample data, from the synthetic setup made by
// assets/demo/make-demo-home.mjs. home, cwd and env are all passed explicitly (env is empty, so
// CLAUDE_CONFIG_DIR cannot apply): the real home folder is never read.
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectInventory } from '../src/inventory-node.mjs';
import { parsePasted } from '../src/parse-pasted.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

export async function genSample() {
  const home = await mkdtemp(path.join(os.tmpdir(), 'abo-sample-'));
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'assets/demo/make-demo-home.mjs'), home], { stdio: 'ignore', env: { ...process.env, HOME: home, USERPROFILE: home } });
    const raw = await collectInventory({ home, cwd: path.join(home, 'project'), env: {} });
    // The paste reader copies only known fields, so no label or path can come through.
    const { inventory, error } = parsePasted(JSON.stringify(raw), null);
    if (error) throw new Error(error);
    return `${JSON.stringify(inventory, null, 2)}\n`;
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await mkdir(path.join(ROOT, 'site/data'), { recursive: true });
  await writeFile(path.join(ROOT, 'site/data/sample-export.json'), await genSample());
  process.stdout.write('wrote site/data/sample-export.json\n');
}
