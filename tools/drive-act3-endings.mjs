// 七个结局逐条浏览器验收：每个结局从第 14 天晨报走到结局屏。
// 主路线用真实第 9–14 天夹具；哗变/东缘/沉默用只影响第 14 天的测试场景，
// 因为这些结局需要前面很多天累积出的低秩序/失败/东缘状态。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CASES_ALL = [
  { id: 'truth', title: '头版', route: 'truth', edition: 1 },
  { id: 'autonomy', title: '城下之盟', route: 'autonomy', edition: 3 },
  { id: 'evac', title: '空城', route: 'evac', edition: 3 },
  { id: 'hold', title: '守住', route: 'hold', edition: 2 },
  { id: 'mutiny', title: '哗变', route: 'hold', scenario: 'mutiny', edition: 3 },
  { id: 'east', title: '东缘', route: 'hold', scenario: 'east', edition: 1 },
  { id: 'silence', title: '沉默', route: 'truth', scenario: 'silence', edition: 3 },
];

const only = process.env.ENDING_CASE;
const CASES = only ? CASES_ALL.filter((c) => c.id === only) : CASES_ALL;

let failed = 0;
const results = [];

for (let index = 0; index < CASES.length; index += 1) {
  const test = CASES[index];
  const port = 9480 + index;
  const profile = await mkdtemp(join(tmpdir(), `beiling-end-${test.id}-`));
  const query = new URLSearchParams({ skipIntro: '1', devDay: '14', route: test.route, supply: '0' });
  if (test.scenario) query.set('scenario', test.scenario);
  const url = `http://127.0.0.1:5173/?${query}`;
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--window-size=1920,1080', url,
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
    const pressUntil = async (fn, label, max = 20) => {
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

    await cdp('Runtime.enable');
    await cdp('Page.enable');
    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
    });
    await sleep(1200);
    await run('document.fonts.ready');
    await sleep(300);

    await waitFor(async () => {
      const m = await run('window.__map ? window.__map.snapshot() : null');
      return m?.phase === 'ready' ? m : null;
    }, `${test.id} map`);
    await waitIdle();
    await click(240, 150);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.day === 14 && x?.phase === 'news' ? x : null;
    }, `${test.id} news`);
    await waitIdle();
    await sleep(600);
    await click(240, 150);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.phase === 'final' && x?.sheet?.visible ? x : null;
    }, `${test.id} final sheet`);
    await sleep(300);
    await key(`Digit${test.edition}`, String(test.edition), 48 + test.edition);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.consequence?.visible ? x : null;
    }, `${test.id} consequence`);
    await sleep(500);
    await key('Space', ' ', 32);
    const end = await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.ending?.visible ? x : null;
    }, `${test.id} ending`);
    await sleep(900);
    await shot(`act3-ending-${test.id}.png`);
    // 第二页：代价与落款。确认正文、统计和落款不会被大字压住。
    await key('Space', ' ', 32);
    await sleep(900);
    await shot(`act3-ending-${test.id}-2.png`);
    const game = await gameSnapshot();
    const errors = await run('window.__errors ?? []');
    const missing = await run('window.__bitmapText?.missing?.() ?? []');
    const fallback = await run('window.__bitmapText?.fallbackFonts?.() ?? []');
    if (end.ending?.title !== test.title) {
      throw new Error(`expected ending ${test.title}, got ${end.ending?.title}`);
    }
    if (game.ending !== test.id) throw new Error(`game ending ${game.ending} != ${test.id}`);
    if (errors.length) throw new Error(`console errors: ${JSON.stringify(errors)}`);
    if (missing.length) throw new Error(`missing glyphs: ${JSON.stringify(missing)}`);
    if (fallback.length) throw new Error(`native font fallback: ${JSON.stringify(fallback)}`);
    results.push({ id: test.id, title: test.title, path: game.path, ending: game.ending });
    console.log(`PASS ending ${test.id} / ${test.title}`);
    ws.close();
  } catch (err) {
    failed += 1;
    console.error(`FAIL ${test.id}:`, err?.message || String(err));
  } finally {
    if (chrome.exitCode === null) {
      spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
    }
    await sleep(200);
    await rm(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }).catch(() => {});
  }
}

console.log('endings', JSON.stringify(results));
if (failed) {
  console.error(`drive-act3-endings FAIL: ${failed}/${CASES.length}`);
  process.exit(1);
}
console.log(`drive-act3-endings PASS: ${CASES.length}/${CASES.length}`);
