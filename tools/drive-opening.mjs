// 用真实鼠标/键盘事件走一遍开局，验证玩家实际能玩，不只验证调试 API。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1';
const PORT = 9454;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-drive-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', BASE,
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
  const snapshot = () => run('window.__opening.snapshot()');
  const click = async (lx, ly) => {
    const x = lx * SCALE;
    const y = ly * SCALE;
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(30);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  const key = async (code, keyName, keyCode) => {
    await cdp('Input.dispatchKeyEvent', {
      type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: keyCode,
    });
    await sleep(30);
    await cdp('Input.dispatchKeyEvent', {
      type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: keyCode,
    });
  };
  const shot = async (name) => {
    const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
    console.log('shot', name);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(1400);
  await run('document.fonts.ready');
  await sleep(400);

  console.log('0 start', (await snapshot()).phase);
  await click(240, 135);
  await sleep(2400);
  const afterStart = await snapshot();
  console.log('1 after click', afterStart.phase, 'audio', afterStart.audio);
  if ((await snapshot()).phase !== 'ringing') throw new Error('start click did not reach ringing');
  await shot('drive-opening-1-ringing.png');

  await click(128, 210);
  await sleep(700);
  console.log('2 after phone click', (await snapshot()).phase);
  if ((await snapshot()).phase !== 'call') throw new Error('phone click did not answer');
  await shot('drive-opening-2-call.png');

  for (let i = 0; i < 40; i += 1) {
    const s = await snapshot();
    if (s.choice) break;
    await click(240, 150);
    await sleep(160);
  }
  const atChoice = await snapshot();
  console.log('3 choice', JSON.stringify(atChoice.choice));
  if (!atChoice.choice) throw new Error('choice did not open');
  await shot('drive-opening-3-choice.png');

  await click(88, 216);
  await sleep(800);
  const afterPick = await snapshot();
  console.log('4 after strip click', afterPick.phase, afterPick.chosen);
  if (afterPick.phase !== 'aftermath') throw new Error('strip click did not choose');
  await shot('drive-opening-4-aftermath.png');

  for (let i = 0; i < 30; i += 1) {
    if ((await snapshot()).phase === 'title') break;
    await click(240, 150);
    await sleep(160);
  }
  await sleep(700);
  console.log('5 title', (await snapshot()).phase);
  if ((await snapshot()).phase !== 'title') throw new Error('did not reach title');
  await shot('drive-opening-5-title.png');

  await key('KeyR', 'r', 82);
  await sleep(300);
  console.log('6 after R', (await snapshot()).phase);
  if ((await snapshot()).phase !== 'start') throw new Error('R did not restart');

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
