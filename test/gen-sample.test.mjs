import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { genSample } from '../scripts/gen-sample.mjs';

const committed = readFileSync(new URL('../site/data/sample-export.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const demo = readFileSync(new URL('../assets/demo/make-demo-home.mjs', import.meta.url), 'utf8');
const topics = [...demo.slice(demo.indexOf('const topics'), demo.indexOf('topics.forEach')).matchAll(/'([^']+)'/g)].map((m) => m[1].replace(/ /g, '-'));

test('the committed sample is exactly what the synthetic setup produces', async () => {
  assert.equal(committed, await genSample());
});
test('it holds only synthetic names and no user path', () => {
  const inv = JSON.parse(committed);
  assert.equal(topics.length, 24);
  assert.deepEqual(inv.skills.map((s) => s.name).sort(), [...topics].sort());
  for (const list of [inv.agents, inv.plugins, inv.mcpServers, inv.problems]) assert.deepEqual(list, []);
  assert.equal(inv.usage, null);
  for (const bad of [os.homedir(), os.userInfo().username, os.tmpdir(), '\\\\', '/Users/', '/home/']) {
    assert.ok(!committed.toLowerCase().includes(bad.toLowerCase()), `contains ${bad}`);
  }
});
