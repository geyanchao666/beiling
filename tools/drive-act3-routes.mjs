// 第三幕三条非真相路线的浏览器验收：路线图 → 配套 → 第 12 天路线动作 → 第 13 夜 → 结局。
// 真相线由 drive-act3.mjs 覆盖；这里验证自治、撤城、守城的选择链和结局屏。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CASES = [
  { route: 'autonomy', routeKey: 2, prepKey: 1, actionKey: 3, edition: 3, title: '城下之盟' },
  { route: 'evac', routeKey: 3, prepKey: 1, actionKey: 1, edition: 3, title: '空城' },
  { route: 'hold', routeKey: 1, prepKey: 2, actionKey: 2, edition: 2, title: '守住' },
];

function chromeArgs(port, profile, url) {
  return [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--window-size=1920,1080', url,
  ];
}

async function runCase(test, index) {
  const port = 9490 + index;
  const profile = await mkdtemp(join(tmpdir(), `beiling-route-${test.route}-`));
  const url = `http://127.0.0.1:5173/?skipIntro=1&devDay=11&route=${test.route}&supply=0`;
  const chrome = spawn(CHROME, chromeArgs(port, profile, url), { stdio: 'ignore' });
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
    const daySnapshot = () => run('window.__day ? window.__day.snapshot() : null');
    const gameSnapshot = () => run('window.__game.snapshot()');
    const click = async (lx, ly) => {
      await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x: lx * SCALE, y: ly * SCALE, button: 'left', clickCount: 1 });
      await sleep(30);
      await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: lx * SCALE, y: ly * SCALE, button: 'left', clickCount: 1 });
    };
    const key = async (code, keyName, keyCode) => {
      await cdp('Input.dispatchKeyEvent', { type: 'keyDown', code, key: keyName, windowsVirtualKeyCode: keyCode });
      await sleep(30);
      await cdp('Input.dispatchKeyEvent', { type: 'keyUp', code, key: keyName, windowsVirtualKeyCode: keyCode });
    };
    const waitIdle = async () => {
      for (let i = 0; i < 40; i += 1) {
        if (!(await run('window.__transition.busy()'))) return;
        await sleep(100);
      }
    };
    const waitFor = async (fn, label, n = 100) => {
      let value = null;
      for (let i = 0; i < n; i += 1) {
        value = await fn();
        if (value) return value;
        await sleep(150);
      }
      throw new Error(`timeout waiting for ${label}: ${JSON.stringify(await daySnapshot())}`);
    };
    const pressUntil = async (fn, label, max = 30) => {
      for (let i = 0; i < max; i += 1) {
        const hit = await fn();
        if (hit) return hit;
        await key('Space', ' ', 32);
        await sleep(260);
      }
      throw new Error(`timeout pressing for ${label}: ${JSON.stringify(await daySnapshot())}`);
    };
    const shot = async (name) => {
      const s = await cdp('Page.captureScreenshot', { format: 'png', fromSurface: true });
      await writeFile(join(ROOT, 'evidence', name), Buffer.from(s.data, 'base64'));
    };
    const enterDay = async (day) => {
      await waitFor(async () => {
        const m = await run('window.__map ? window.__map.snapshot() : null');
        return m?.phase === 'ready' ? m : null;
      }, `${test.route} day ${day} map`);
      await waitIdle();
      await click(240, 150);
      await waitFor(async () => {
        const x = await daySnapshot();
        return x?.day === day && x?.phase === 'news' ? x : null;
      }, `${test.route} day ${day} news`);
      await waitIdle();
      await sleep(600);
      await click(240, 150);
      await waitFor(async () => {
        const x = await daySnapshot();
        return x?.intel?.visible && x.intel.ready ? x : null;
      }, `${test.route} day ${day} intel`);
      await sleep(250);
      await run('window.__day.skipMorning()');
    };
    const finishDay = async () => {
      await pressUntil(async () => {
        const x = await daySnapshot();
        return x?.phase === 'dayEnd' ? x : null;
      }, `${test.route} dayEnd`);
      await sleep(700);
      await key('Space', ' ', 32);
      await waitIdle();
    };

    await cdp('Runtime.enable');
    await cdp('Page.enable');
    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
    });
    await sleep(1200);
    await run('document.fonts.ready');
    await sleep(300);

    await enterDay(11);
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.route?.visible ? x : null;
    }, `${test.route} route board`);
    await sleep(400);
    await shot(`act3-route-${test.route}.png`);
    await key(`Digit${test.routeKey}`, String(test.routeKey), 48 + test.routeKey);
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.sheet?.visible && x.sheet.options.length === 2 ? x : null;
    }, `${test.route} prep sheet`);
    await key(`Digit${test.prepKey}`, String(test.prepKey), 48 + test.prepKey);
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.phase === 'night' ? x : null;
    }, `${test.route} day 11 night`);
    await finishDay();

    await enterDay(12);
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.sheet?.visible && x.sheet.options.length >= 3 ? x : null;
    }, `${test.route} action sheet`);
    await key(`Digit${test.actionKey}`, String(test.actionKey), 48 + test.actionKey);
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.phase === 'night' ? x : null;
    }, `${test.route} day 12 night`);
    await finishDay();

    await enterDay(13);
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.sheet?.visible && x.sheet.options.length === 5 ? x : null;
    }, `${test.route} last night`);
    await key('Digit1', '1', 49);
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.phase === 'night' ? x : null;
    }, `${test.route} day 13 night`);
    await finishDay();

    await waitFor(async () => {
      const m = await run('window.__map ? window.__map.snapshot() : null');
      return m?.phase === 'ready' ? m : null;
    }, `${test.route} day 14 map`);
    await waitIdle();
    await click(240, 150);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.day === 14 && x?.phase === 'news' ? x : null;
    }, `${test.route} day 14 news`);
    await waitIdle();
    await sleep(600);
    await click(240, 150);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.phase === 'final' && x?.sheet?.visible ? x : null;
    }, `${test.route} final`);
    await key(`Digit${test.edition}`, String(test.edition), 48 + test.edition);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.consequence?.visible ? x : null;
    }, `${test.route} final consequence`);
    await sleep(500);
    await key('Space', ' ', 32);
    const end = await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.ending?.visible ? x : null;
    }, `${test.route} ending`);
    await sleep(900);
    await shot(`act3-ending-route-${test.route}.png`);
    const game = await gameSnapshot();
    const errors = await run('window.__errors ?? []');
    const missing = await run('window.__bitmapText?.missing?.() ?? []');
    if (game.path !== test.route) throw new Error(`path ${game.path} != ${test.route}`);
    if (end.ending?.title !== test.title) throw new Error(`ending ${end.ending?.title} != ${test.title}`);
    if (game.ending !== test.route) throw new Error(`ending id ${game.ending} != ${test.route}`);
    if (errors.length) throw new Error(`console errors: ${JSON.stringify(errors)}`);
    if (missing.length) throw new Error(`missing glyphs: ${JSON.stringify(missing)}`);
    console.log(`PASS route ${test.route} / ${test.title}`);
    ws.close();
  } finally {
    if (chrome.exitCode === null) {
      spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
    }
    await sleep(200);
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => {});
  }
}

let failed = 0;
for (let i = 0; i < CASES.length; i += 1) {
  try {
    await runCase(CASES[i], i);
  } catch (err) {
    failed += 1;
    console.error(`FAIL route ${CASES[i].route}:`, err?.message || String(err));
  }
}
if (failed) {
  console.error(`drive-act3-routes FAIL: ${failed}/${CASES.length}`);
  process.exit(1);
}
console.log(`drive-act3-routes PASS: ${CASES.length}/${CASES.length}`);
