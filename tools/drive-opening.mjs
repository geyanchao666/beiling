// 用真实鼠标/键盘事件走一遍开局，验证玩家实际能玩，不只验证调试 API。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&supply=0';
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
  let s = await snapshot();
  console.log('1 intel', s.phase, JSON.stringify(s.intel));
  if (s.phase !== 'intel' || !s.intel?.visible) throw new Error('opening intel folder missing');
  if (s.intel.page !== 0 || s.intel.kind !== 'briefing') {
    throw new Error(`opening intel should open on briefing: ${JSON.stringify(s.intel)}`);
  }
  await sleep(350);
  await shot('drive-opening-1a-intel.png');

  for (let page = 1; page <= 3; page += 1) {
    await click(240, 150);
    await sleep(350);
    s = await snapshot();
    if (s.intel?.page !== page) throw new Error(`opening intel page ${page}: ${JSON.stringify(s.intel)}`);
  }
  if (s.intel.photoLoaded !== true) throw new Error('opening intel photo did not decode');
  await shot('drive-opening-1b-photo.png');

  await key('Escape', 'Escape', 27);
  await sleep(500);
  s = await snapshot();
  console.log('1c special intro', s.phase, JSON.stringify(s.subtitle));
  if (s.phase !== 'specialIntro') throw new Error(`opening special intro missing: ${s.phase}`);
  await shot('drive-opening-1c-shell.png');

  for (let i = 0; i < 6; i += 1) {
    if (s.phase === 'special') break;
    await click(240, 150);
    await sleep(220);
    s = await snapshot();
  }
  console.log('1d special sheet', JSON.stringify(s.sheet));
  if (s.phase !== 'special' || !s.sheet?.visible) throw new Error('opening special sheet missing');
  if (s.sheet.options.join(',') !== 'go-south,stay-desk,trust-qin') {
    throw new Error(`opening special options: ${s.sheet.options.join(',')}`);
  }
  await shot('drive-opening-1d-sheet.png');

  await click(240, 176);
  await sleep(400);
  s = await snapshot();
  console.log('1e special result', s.phase, s.microChoice, JSON.stringify(s.subtitle));
  if (s.phase !== 'specialAfter' || s.microChoice !== 'go-south') {
    throw new Error(`opening special result wrong: ${s.phase}/${s.microChoice}`);
  }
  await shot('drive-opening-1e-result.png');

  for (let i = 0; i < 6; i += 1) {
    if (s.phase === 'ringing') break;
    await click(240, 150);
    await sleep(220);
    s = await snapshot();
  }
  if (s.phase !== 'ringing') throw new Error(`opening did not ring after special: ${s.phase}`);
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
  await sleep(450);
  await shot('drive-opening-3-choice.png');

  await click(240, 195);
  await sleep(220);
  await shot('drive-opening-3b-stamp.png');
  await sleep(700);
  const afterPick = await snapshot();
  console.log('4 after strip click', afterPick.phase, afterPick.chosen, JSON.stringify(afterPick.consequence));
  if (afterPick.phase !== 'aftermath') throw new Error('strip click did not choose');
  if (!afterPick.consequence.visible) throw new Error('consequence still did not open');
  if (afterPick.consequence.key !== `opening-${afterPick.chosen}`) {
    throw new Error(`consequence key is ${afterPick.consequence.key}`);
  }
  await shot('drive-opening-4-consequence.png');

  await click(240, 150);
  await sleep(300);
  const afterConsequence = await snapshot();
  console.log('4b after consequence', afterConsequence.phase, JSON.stringify(afterConsequence.subtitle));
  if (afterConsequence.consequence.visible) throw new Error('consequence still did not close');
  if (!afterConsequence.subtitle) throw new Error('aftermath subtitle did not resume');
  await shot('drive-opening-4b-aftermath.png');

  let nightSeen = false;
  for (let i = 0; i < 34; i += 1) {
    const live = await snapshot();
    if (live.phase === 'night' && !nightSeen) {
      console.log('4c night', JSON.stringify(live.subtitle));
      if (live.microChoice !== 'go-south') throw new Error(`opening night micro: ${live.microChoice}`);
      nightSeen = true;
      await sleep(400);
      await shot('drive-opening-4c-night.png');
    }
    if (live.phase === 'title') break;
    await click(240, 150);
    await sleep(160);
  }
  if (!nightSeen) throw new Error('opening night close did not appear');
  await sleep(700);
  const atTitle = await snapshot();
  console.log('5 title', atTitle.phase, atTitle.microChoice);
  if (atTitle.phase !== 'title') throw new Error('did not reach title');
  if (atTitle.microChoice !== 'go-south') throw new Error(`opening microChoice: ${atTitle.microChoice}`);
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
