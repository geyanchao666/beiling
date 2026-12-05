// 用真实鼠标/空格走完 AI 电影静帧序幕，验证每一段和最后的办公室电话。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?cinematic=1';
const PORT = 9462;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-cinematic-'));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', BASE,
], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 150; i += 1) {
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
  const intro = () => run('window.__intro ? window.__intro.snapshot() : null');
  const opening = () => run('window.__opening ? window.__opening.snapshot() : null');
  const click = async (lx, ly) => {
    const x = lx * SCALE;
    const y = ly * SCALE;
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await sleep(30);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  };
  const key = async (code, keyName, keyCode) => {
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: keyCode });
    await sleep(30);
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: keyCode });
  };
  const shot = async (name) => {
    const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
    console.log('shot', name);
  };
  const advanceShot = async (currentKey) => {
    // 空格现在逐句推进：补完当前句 → 下一句 → 下一段
    for (let i = 0; i < 24; i += 1) {
      await key('Space', ' ', 32);
      await sleep(90);
      const x = await intro();
      if (!x || x.phase !== 'shot' || x.shot !== currentKey) return x;
    }
    throw new Error(`could not advance past ${currentKey}`);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(2600);
  await run('document.fonts.ready');
  await sleep(500);

  const kind = await run('window.__introKind');
  console.log('kind', kind);
  if (kind !== 'cinematic') throw new Error(`expected cinematic intro, got ${kind}`);

  let s = await intro();
  console.log('0 start', s.phase, 'images', JSON.stringify(s.images));
  if (s.phase !== 'start') throw new Error(`expected start, got ${s.phase}`);
  await shot('cin-0-title.png');

  await click(240, 135);
  await sleep(2700);
  s = await intro();
  console.log('1 trench', s.phase, s.shot, s.shotT, 'dialogue', JSON.stringify(s.dialogue));
  if (s.phase !== 'shot' || s.shot !== 'trench') throw new Error('did not enter trench');
  if (!s.dialogue) throw new Error('trench has no soldier dialogue');
  const blips = await run('window.__audio ? window.__audio.blipCount : 0');
  console.log('blips', blips);
  if (!blips) throw new Error('dialogue blips did not play');
  await shot('cin-1-trench.png');

  const steps = [
    { key: 'trenchClose', file: 'cin-2-trench-close.png', wait: 5000, silent: false },
    { key: 'city', file: 'cin-3-city.png', wait: 3200, silent: false },
    { key: 'ration', file: 'cin-4-ration.png', wait: 3400, silent: false },
    { key: 'press', file: 'cin-5-press.png', wait: 4200, silent: false },
    { key: 'hospital', file: 'cin-6-hospital.png', wait: 3800, silent: false },
    { key: 'street', file: 'cin-7-street.png', wait: 4800, silent: false },
    { key: 'rail', file: 'cin-8-rail.png', wait: 4200, silent: false },
    { key: 'map', file: 'cin-9-map.png', wait: 4200, silent: false },
    { key: 'trenchEnd', file: 'cin-10-trench-end.png', wait: 4800, silent: false },
    { key: 'brief', file: 'cin-11-brief.png', wait: 3500, silent: true },
    { key: 'office', file: 'cin-12-office.png', wait: 3200, silent: true },
  ];
  let current = 'trench';
  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    s = await advanceShot(current);
    if (!s || s.phase !== 'shot' || s.shot !== step.key) {
      throw new Error(`did not enter ${step.key}, got ${s?.shot}`);
    }
    await sleep(step.wait);
    s = await intro();
    console.log(`${i + 2} ${step.key}`, s.phase, s.shot, s.shotT, 'dialogue', JSON.stringify(s.dialogue));
    if (step.silent && s.dialogue) throw new Error(`${step.key} should be silent`);
    if (!step.silent && !s.dialogue) throw new Error(`${step.key} has no soldier dialogue`);
    await shot(step.file);

    // 专门回到南门，等新增的“吃土”那句出来，截一张证据图
    if (step.key === 'street') {
      await run('window.__intro.jump(6)');
      await sleep(13200);
      const supply = await intro();
      console.log('street supply line', JSON.stringify(supply.dialogue));
      if (!supply.dialogue || !supply.dialogue.text.includes('吃土')) {
        throw new Error('new supply-line dialogue did not appear');
      }
      await shot('cin-7b-street-supply.png');
    }
    current = step.key;
  }

  s = await advanceShot('office');
  await sleep(2200);
  const o = await opening();
  const blipsEnd = await run('window.__audio ? window.__audio.blipCount : 0');
  console.log('8 game office', s?.phase, o?.phase, 'transition', await run('window.__transition'));
  console.log('blips end', blipsEnd);
  if (!o || o.phase !== 'ringing') throw new Error('did not reach game office ringing');
  if (blipsEnd < 10) throw new Error(`too few dialogue blips: ${blipsEnd}`);
  await shot('cin-13-game-office.png');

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
