// Renders site/og-card-1200x630.png from assets/og-card.html and seals both in assets/og-card.json.
// Needs a local Chrome or Chromium (set CHROME_PATH if it is not in a usual place). It runs headless
// with a throwaway profile, so no window appears. No packages: it speaks the DevTools protocol over
// Node's own WebSocket. The picture uses system fonts, so its pixels depend on the machine.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { heroBar } from '../src/figures.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const WIDTH = 1200;
const HEIGHT = 630;
const KEEP = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);
const sha = (data) => createHash('sha256').update(data).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The card's HTML, filled from the same files the site is built from.
export async function buildOgHtml({ root = ROOT } = {}) {
  const read = async (f) => (await readFile(path.join(root, f), 'utf8')).replace(/\r\n/g, '\n');
  const sample = JSON.parse(await read('site/data/sample.json'));
  const { totals, estimate } = sample.report;
  const n = (v) => v.toLocaleString('en-US');
  const values = {
    tokens: /:root \{[\s\S]*?\n\}/.exec(await read('site/style.css'))[0],
    headline: /<h1 id="hero-h">([^<]+)<\/h1>/.exec(await read('site/pages/index.html'))[1],
    total: n(totals.fixedTokens),
    low: n(estimate.low),
    high: n(estimate.high),
    memory: n(totals.claudeMdTokens),
    skillCount: String(totals.skills),
    skillTokens: n(totals.skillTokens),
    bar: heroBar(sample),
  };
  return (await read('assets/og-card.html')).replace(/\{\{(\w+)\}\}/g, (whole, key) => {
    if (!(key in values)) throw new Error(`unknown field ${whole}`);
    return values[key];
  });
}

// Keeps only the chunks needed to draw the picture: no text, time, colour profile or EXIF.
export function stripPng(png) {
  const parts = [png.subarray(0, 8)];
  for (let at = 8; at < png.length;) {
    const end = at + 12 + png.readUInt32BE(at);
    if (KEEP.has(png.toString('latin1', at + 4, at + 8))) parts.push(png.subarray(at, end));
    at = end;
  }
  return Buffer.concat(parts);
}

function findChrome() {
  const places = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  const found = places.find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome not found: set CHROME_PATH to its executable');
  return found;
}

async function photograph(htmlFile, profile) {
  const chrome = spawn(findChrome(), ['--headless=new', '--window-position=-32000,-32000', `--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
  const exited = new Promise((r) => chrome.once('exit', r));
  let socket = null;
  try {
    let port = null;
    for (let i = 0; i < 150 && !port; i++) {
      await sleep(100);
      try { port = (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; } catch { /* not yet */ }
    }
    if (!port) throw new Error('Chrome did not start');
    const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    const waiting = new Map();
    let id = 0;
    socket.onmessage = (m) => {
      const d = JSON.parse(m.data);
      waiting.get(d.id)?.(d);
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const n = ++id;
      waiting.set(n, (d) => (d.error ? reject(new Error(`${method}: ${d.error.message}`)) : resolve(d.result)));
      socket.send(JSON.stringify({ id: n, method, params }));
    });
    await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: pathToFileURL(htmlFile).href });
    await sleep(1000);
    const { result } = await send('Runtime.evaluate', { returnByValue: true, expression: `Math.ceil(document.querySelector('.note').getBoundingClientRect().bottom)` });
    if (!(result.value <= HEIGHT - 24)) throw new Error(`the card does not fit: text ends at ${result.value}px`);
    const shot = await send('Page.captureScreenshot', { format: 'png' });
    await send('Browser.close').catch(() => {});
    return Buffer.from(shot.data, 'base64');
  } finally {
    socket?.close();
    chrome.kill();
    await exited;
  }
}

async function main() {
  const html = await buildOgHtml();
  const dir = await mkdtemp(path.join(os.tmpdir(), 'abo-og-render-'));
  try {
    const file = path.join(dir, 'card.html');
    await writeFile(file, html);
    const png = stripPng(await photograph(file, path.join(dir, 'profile')));
    const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
    if (size[0] !== WIDTH || size[1] !== HEIGHT) throw new Error(`rendered ${size.join('x')}`);
    await writeFile(path.join(ROOT, 'site/og-card-1200x630.png'), png);
    await writeFile(path.join(ROOT, 'assets/og-card.json'), `${JSON.stringify({ source: sha(html), png: sha(png) }, null, 2)}\n`);
    process.stdout.write(`wrote site/og-card-1200x630.png (${png.length} bytes)\n`);
  } finally {
    // Chrome can hold its profile for a moment after exiting.
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
