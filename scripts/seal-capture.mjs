// Run after recording assets/audit-demo.tape and cropping the still. Writes site/data/capture.json,
// which ties the PNG to the output in site/data/sample.json: when the sample changes, the test
// fails until the picture is recorded again.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { outputHash } from './gen-sample.mjs';

const at = (f) => new URL(`../${f}`, import.meta.url);
const png = await readFile(at('site/media/audit-run.png'));
const sample = JSON.parse(await readFile(at('site/data/sample.json'), 'utf8'));
const seal = { png: createHash('sha256').update(png).digest('hex'), output: outputHash(sample.output), width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
await writeFile(at('site/data/capture.json'), `${JSON.stringify(seal, null, 2)}\n`);
process.stdout.write(`sealed ${seal.width}x${seal.height}\n`);
