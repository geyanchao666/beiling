// 主页验收：菜单/设置/音量持久化，以及从主页进入序幕时不再出现第二张标题卡。
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = 0;
function check(name, ok, extra = '') {
  console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : extra);
  if (!ok) failed += 1;
}

const profile = await mkdtemp(join(tmpdir(), 'beiling-title-'));
const port = 9491;
const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--window-size=1920,1080', 'http://127.0.0.1:5173/',
], { stdio: 'ignore' });

try {
  let target;
  for (let i = 0; i < 120; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page' && t.url.startsWith('http://127.0.0.1:5173/'));
      if (target) break;
    } catch {}
    await sleep(150);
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
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const n = id++;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const run = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const click = async (lx, ly) => {
    const p = await run(`window.__clientPoint(${lx}, ${ly})`);
    await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await sleep(30);
    await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  };
  const key = async (code, keyName, keyCode) => {
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: keyCode });
    await sleep(30);
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: keyCode });
  };
  const waitFor = async (fn, label, n = 120) => {
    for (let i = 0; i < n; i += 1) {
      const value = await fn();
      if (value) return value;
      await sleep(150);
    }
    throw new Error(`timeout waiting for ${label}`);
  };
  const titleSnapshot = () => run('window.__title ? window.__title.snapshot() : null');
  const shot = async (name) => {
    await mkdir(join(ROOT, 'evidence'), { recursive: true });
    const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  if (process.env.EMU_SCALE === '125') {
    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 1536, height: 834, deviceScaleFactor: 1.25, mobile: false,
    });
  }

  const menu = await waitFor(async () => {
    const s = await titleSnapshot();
    return s?.phase === 'menu' ? s : null;
  }, 'title menu');
  check('title boots into menu', menu.phase === 'menu' && menu.menu.length === 3, JSON.stringify(menu));
  check('default settings', menu.settings.master === 0.7 && menu.settings.music === 1 && menu.settings.sfx === 0.8 && menu.settings.muted === false, JSON.stringify(menu.settings));
  check('title-bg loaded', await run("window.__consequenceImages.includes('title-bg')"));
  const endingKeys = await run("['mutiny','truth','autonomy','evac','hold','east','silence'].map((x) => window.__consequenceImages.includes('ending-' + x))");
  check('all ending stills loaded', endingKeys.every(Boolean), JSON.stringify(endingKeys));
  await sleep(1200);
  await shot('title-menu.png');

  // 打开设置：点“设置”菜单项。
  await click(120, 185);
  let s = await waitFor(async () => {
    const x = await titleSnapshot();
    return x?.overlay === 'settings' ? x : null;
  }, 'settings overlay');
  check('settings opens from menu', s.overlay === 'settings');

  await key('ArrowLeft', 'ArrowLeft', 37);
  await key('ArrowLeft', 'ArrowLeft', 37);
  s = await titleSnapshot();
  check('master volume down', s.settings.master === 0.5, JSON.stringify(s.settings));
  check('audio master applied', await run('window.__audio.volumes.master === 0.5'));

  await key('ArrowDown', 'ArrowDown', 40);
  await key('ArrowLeft', 'ArrowLeft', 37);
  s = await titleSnapshot();
  check('music volume down', s.settings.music === 0.9, JSON.stringify(s.settings));
  check('music volume applied', await run('window.__audio.volumes.music === 0.9'));

  await key('ArrowDown', 'ArrowDown', 40);
  await key('ArrowLeft', 'ArrowLeft', 37);
  s = await titleSnapshot();
  check('sfx volume down', s.settings.sfx === 0.7, JSON.stringify(s.settings));

  await key('ArrowDown', 'ArrowDown', 40);
  await key('Enter', 'Enter', 13);
  s = await titleSnapshot();
  check('mute toggles', s.settings.muted === true, JSON.stringify(s.settings));
  check('audio mute applied', await run('window.__audio.muted === true'));
  await shot('title-settings.png');

  const stored = await run("JSON.parse(localStorage.getItem('beiling.settings.v1') || 'null')");
  check('settings persisted', stored?.master === 0.5 && stored?.music === 0.9 && stored?.sfx === 0.7 && stored?.muted === true, JSON.stringify(stored));

  await key('Escape', 'Escape', 27);
  s = await titleSnapshot();
  check('escape closes overlay', s.overlay === null, JSON.stringify(s));

  // 刷新后设置还在；再关静音，从主页开始。
  await cdp('Page.reload');
  s = await waitFor(async () => {
    const x = await titleSnapshot();
    return x?.phase === 'menu' ? x : null;
  }, 'title after reload');
  check('settings survive reload', s.settings.master === 0.5 && s.settings.music === 0.9 && s.settings.sfx === 0.7 && s.settings.muted === true, JSON.stringify(s.settings));

  await click(120, 185);
  await waitFor(async () => (await titleSnapshot())?.overlay === 'settings', 'settings again');
  await key('ArrowDown', 'ArrowDown', 40);
  await key('ArrowDown', 'ArrowDown', 40);
  await key('ArrowDown', 'ArrowDown', 40);
  await key('Enter', 'Enter', 13);
  s = await titleSnapshot();
  check('unmute before start', s.settings.muted === false, JSON.stringify(s.settings));
  await key('Escape', 'Escape', 27);

  await run('window.__title.openCredits()');
  await sleep(300);
  await shot('title-credits.png');
  await run('window.__title.closeOverlay()');

  await click(120, 158);
  s = await titleSnapshot();
  check('start pressed', s.started === true, JSON.stringify(s));

  await waitFor(async () => {
    const busy = await run('window.__transition.busy()');
    return busy === false;
  }, 'transition idle');
  const intro = await waitFor(async () => {
    const snap = await run('window.__intro ? window.__intro.snapshot() : null');
    return snap ? snap : null;
  }, 'intro mounted');
  check('starts cinematic intro', (await run('window.__introKind')) === 'cinematic');
  check('intro skips its own start card', intro.phase === 'shot', JSON.stringify(intro));
  check('intro first shot is running', intro.shotIndex === 0 && intro.shotT >= 0, JSON.stringify(intro));
  check('no runtime errors', (await run('window.__errors.length')) === 0, JSON.stringify(await run('window.__errors')));
  const missing = await run('window.__bitmapText?.missing?.() ?? []');
  const fallback = await run('window.__bitmapText?.fallbackFonts?.() ?? []');
  check('no missing glyphs', missing.length === 0, JSON.stringify(missing));
  check('no native font fallback', fallback.length === 0, JSON.stringify(fallback));
} finally {
  chrome.kill();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}

if (failed) {
  console.log(`drive-title FAILED: ${failed}`);
  process.exit(1);
}
console.log('drive-title PASS');
