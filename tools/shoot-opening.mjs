// 开局切片自动截图：开始 → 铃响 → 通话 → 头版选择 → 窗外反应 → 标题。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1';
const PORT = 9453;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-shot-'));

const chrome = spawn(CHROME, [
  '--headless=new',
  '--disable-gpu',
  '--no-sandbox',
  '--hide-scrollbars',
  '--mute-audio',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=${profile}`,
  '--window-size=1920,1080',
  BASE,
], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 100; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && t.url.startsWith(BASE));
      if (target) break;
    } catch {}
    await sleep(200);
  }
  if (!target) throw new Error('no target');

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });

  let id = 1;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
    }
  });
  const cdp = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const n = id++;
      pending.set(n, { resolve, reject });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
  const run = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const shot = async (name) => {
    const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
    console.log('shot', name);
  };
  const snapshot = () => run('window.__opening.snapshot()');

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920,
    height: 1080,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await sleep(1400);
  await run('document.fonts.ready');
  await sleep(400);

  console.log('start', JSON.stringify(await snapshot()));
  await shot('opening-1-start.png');

  await run('window.__opening.advance()');
  await sleep(2200);
  console.log('ringing', JSON.stringify(await snapshot()));
  await shot('opening-2-ringing.png');

  await run('window.__opening.answer()');
  await sleep(700);
  console.log('call', JSON.stringify(await snapshot()));
  await shot('opening-3-call.png');

  for (let i = 0; i < 40; i += 1) {
    const s = await snapshot();
    if (s.choice) break;
    await run('window.__opening.advance()');
    await sleep(110);
  }
  const choiceState = await snapshot();
  if (!choiceState.choice) throw new Error('choice did not open');
  console.log('choice', JSON.stringify(choiceState));
  await shot('opening-4-choice.png');

  await run('window.__opening.pick(0)');
  await sleep(800);
  console.log('aftermath', JSON.stringify(await snapshot()));
  await shot('opening-5-headline.png');

  for (let i = 0; i < 30; i += 1) {
    const s = await snapshot();
    if (s.phase === 'title') break;
    await run('window.__opening.advance()');
    await sleep(110);
  }
  await sleep(900);
  console.log('title', JSON.stringify(await snapshot()));
  await shot('opening-6-title.png');

  const errors = await run('window.__errors');
  console.log('errors', JSON.stringify(errors));
  if (errors.length) throw new Error(`runtime errors: ${JSON.stringify(errors)}`);

  ws.close();
} catch (err) {
  console.error('FAILED', err?.stack || String(err));
  process.exitCode = 1;
} finally {
  if (chrome.exitCode === null) {
    spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
  }
  await sleep(300);
  await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => {});
}
