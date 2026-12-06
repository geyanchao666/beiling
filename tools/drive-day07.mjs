// 第 7 天专项：晨报 → 情报夹 → 苏敏的两版校样 → 韩廷/秦戍电话 → 推版 → 旧报对照 → 夜。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&devDay=7&supply=0';
const PORT = 9467;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-day07-'));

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
      target = list.find((t) => t.type === 'page' && t.url.startsWith('http://127.0.0.1:5173/'));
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
  const mapSnapshot = () => run('window.__map ? window.__map.snapshot() : null');
  const daySnapshot = () => run('window.__day ? window.__day.snapshot() : null');
  const gameSnapshot = () => run('window.__game.snapshot()');
  const mouse = async (type, lx, ly, extra = {}) => {
    await cdp('Input.dispatchMouseEvent', { type, x: lx * SCALE, y: ly * SCALE, ...extra });
  };
  const click = async (lx, ly) => {
    await mouse('mousePressed', lx, ly, { button: 'left', clickCount: 1 });
    await sleep(30);
    await mouse('mouseReleased', lx, ly, { button: 'left', clickCount: 1 });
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
  const waitIdle = async (n = 40) => {
    for (let i = 0; i < n; i += 1) {
      if (!(await run('window.__transition.busy()'))) return;
      await sleep(100);
    }
  };
  const waitFor = async (fn, label, n = 80) => {
    let value = null;
    for (let i = 0; i < n; i += 1) {
      value = await fn();
      if (value) return value;
      await sleep(150);
    }
    throw new Error(`timeout waiting for ${label}`);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(1400);
  await run('document.fonts.ready');
  await sleep(400);

  // ---- 军情图 → 第 7 天 ----
  await waitFor(async () => {
    const m = await mapSnapshot();
    return m?.phase === 'ready' ? m : null;
  }, 'day 7 map ready');
  await waitIdle();
  await click(240, 150);
  let s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.day === 7 && x?.phase === 'news' ? x : null;
  }, 'day 7 news');
  if (s.news.headline !== '南门白旗，未证实') throw new Error(`day 7 headline wrong: ${s.news.headline}`);
  await waitIdle();
  await sleep(500);
  await shot('day07-0-news.png');

  // ---- 情报夹四页 ----
  await click(240, 150);
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'intel' && x.intel?.visible ? x : null;
  }, 'day 7 intel');
  if (!s.intel.secrecy) throw new Error('day 7 intel secrecy missing');
  await sleep(600);
  await shot('day07-1-intel.png');
  for (let i = 0; i < 4; i += 1) {
    await key('Space', ' ', 32);
    await sleep(450);
  }

  // ---- 苏敏的编辑桌：先看伤亡名单 ----
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.sheet?.visible && s.sheet.options?.length === 3) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (!s?.sheet?.visible || s.sheet.options.length !== 3) throw new Error(`su sheet missing: ${s?.phase}`);
  await sleep(400);
  await shot('day07-2-su-proofs.png');
  await key('Digit1', '1', 49);
  await sleep(500);

  // ---- 电话 → 两版校样 ----
  for (let i = 0; i < 14; i += 1) {
    s = await daySnapshot();
    if (s?.headline?.visible) break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.headline?.visible ? x : null;
  }, 'day 7 proofs');
  await sleep(600);
  await shot('day07-3-proofs.png');
  if (s.headline.options?.[0] !== 'truth' || s.headline.options?.[1] !== 'iron') {
    throw new Error(`proof options wrong: ${JSON.stringify(s.headline.options)}`);
  }
  await key('Digit1', '1', 49);
  await sleep(900);

  // ---- 头版后果 ----
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible && x.consequence.key === 'day7-truth' ? x : null;
  }, 'day 7 truth consequence');
  if (s.consequence.hasImage !== true) throw new Error('day 7 truth still missing');
  await shot('day07-4-truth.png');
  await click(240, 135);
  await sleep(500);
  for (let i = 0; i < 10; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'day7OldPapers') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'day7OldPapers' ? x : null;
  }, 'old papers');
  await sleep(400);
  await shot('day07-5-old-papers.png');
  await click(240, 150);
  await sleep(500);

  // ---- 夜 → 日结 ----
  for (let i = 0; i < 14; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'night' || s?.phase === 'dayEnd') break;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  let nightText = '';
  for (let i = 0; i < 14; i += 1) {
    s = await daySnapshot();
    if (s?.phase === 'dayEnd') break;
    if (s?.subtitle?.text) nightText += s.subtitle.text;
    await key('Space', ' ', 32);
    await sleep(350);
  }
  s = await daySnapshot();
  if (s?.phase !== 'dayEnd') throw new Error(`day 7 did not end: ${s?.phase}`);
  if (s.day !== 8) throw new Error(`expected day 8 state, got ${s.day}`);
  await shot('day07-6-end.png');

  const g = await gameSnapshot();
  if (g.choices.day7 !== 'truth') throw new Error(`day7 choice wrong: ${g.choices.day7}`);
  if (g.flags.publicHeadline !== 'truth') throw new Error('publicHeadline missing');
  if (g.knowledge?.publicLevel !== 2) throw new Error(`public level wrong: ${g.knowledge?.publicLevel}`);
  if (g.stats.truth !== 23 || g.stats.trust !== 51 || g.stats.order !== 53) {
    throw new Error(`day 7 stats wrong: ${JSON.stringify(g.stats)}`);
  }
  if (g.factions.press !== 58 || g.factions.garrison !== 64) {
    throw new Error(`day 7 factions wrong: ${JSON.stringify(g.factions)}`);
  }
  if (!nightText.includes('知情') || !nightText.includes('已经公开')) {
    throw new Error(`night knowledge line missing: ${nightText}`);
  }
  if (g.foodDays !== 4 || g.coalDays !== 0 || g.ammoDays !== 3) {
    throw new Error(`day 8 morning stock wrong: ${g.foodDays}/${g.coalDays}/${g.ammoDays}`);
  }
  console.log('day7 state', JSON.stringify({
    choices: g.choices, flags: g.flags, knowledge: g.knowledge,
    stock: [g.foodDays, g.coalDays, g.ammoDays], nightText,
  }));

  const errors = await run('window.__errors');
  const missing = await run('window.__bitmapText.missing()');
  console.log('errors', JSON.stringify(errors));
  console.log('missing glyphs', JSON.stringify(missing));
  if (errors.length) throw new Error(`runtime errors: ${JSON.stringify(errors)}`);
  if (missing.length) throw new Error(`missing glyphs: ${missing.join(' ')}`);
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
