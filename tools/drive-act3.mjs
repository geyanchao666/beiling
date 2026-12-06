// 第三幕专项：第 9 天全流程 + 第 10–14 天地图/晨报/情报/主决断/结局。
// 默认走“真相”路线，验收 UI、状态与最终头版结局。
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?skipIntro=1&devDay=9&route=truth&supply=0';
const PORT = 9471;
const SCALE = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-act3-'));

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
  const waitFor = async (fn, label, n = 100) => {
    let value = null;
    for (let i = 0; i < n; i += 1) {
      value = await fn();
      if (value) return value;
      await sleep(150);
    }
    throw new Error(`timeout waiting for ${label}: ${JSON.stringify(await daySnapshot())}`);
  };
  const pressUntil = async (fn, label, max = 24) => {
    for (let i = 0; i < max; i += 1) {
      const hit = await fn();
      if (hit) return hit;
      await key('Space', ' ', 32);
      await sleep(260);
    }
    throw new Error(`timeout pressing for ${label}: ${JSON.stringify(await daySnapshot())}`);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(1400);
  await run('document.fonts.ready');
  await sleep(500);

  const maps = [];
  const days = [];
  const endings = [];
  for (let day = 9; day <= 13; day += 1) {
    await waitFor(async () => {
      const m = await mapSnapshot();
      return m?.phase === 'ready' ? m : null;
    }, `day ${day} map`);
    await waitIdle();
    await click(240, 150);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.day === day && x?.phase === 'news' ? x : null;
    }, `day ${day} news`);
    await waitIdle();
    await sleep(700);
    const snap = await daySnapshot();
    maps.push({ day, map: await mapSnapshot() });
    days.push({ day, phase: snap.phase, headline: snap.news.headline });
    if (day === 9) await shot('act3-day09-news.png');
    if (day === 9 && snap.news.headline !== '南门血战') {
      throw new Error(`day 9 headline wrong: ${snap.news.headline}`);
    }

    await click(240, 150);
    await waitFor(async () => {
      const x = await daySnapshot();
      return x?.intel?.visible && x.intel.ready ? x : null;
    }, `day ${day} intel`);
    const intel = await daySnapshot();
    await sleep(250);
    if (!intel.intel.secrecy) throw new Error(`day ${day} intel secrecy missing`);

    if (day === 9) {
      // 第 9 天走完整流程，不用 skipMorning。
      for (let i = 0; i < 4; i += 1) {
        await key('Space', ' ', 32);
        await sleep(420);
      }
      await waitFor(async () => {
        const x = await daySnapshot();
        return x?.phase === 'archive' ? x : null;
      }, 'day 9 archive');
      await sleep(400);
      await shot('act3-day09-archive.png');
      await click(240, 150);
      await pressUntil(async () => {
        const x = await daySnapshot();
        return x?.sheet?.visible && x.sheet.options.length === 3 ? x : null;
      }, 'day 9 special sheet');
      await key('Digit1', '1', 49);
      await pressUntil(async () => {
        const x = await daySnapshot();
        return x?.sheet?.visible && x.sheet.options.length === 3 && x.phase === 'main' ? x : null;
      }, 'day 9 main sheet');
      await sleep(300);
      await shot('act3-day09-main.png');
      await key('Digit1', '1', 49);
      await waitFor(async () => {
        const x = await daySnapshot();
        return x?.consequence?.visible ? x : null;
      }, 'day 9 consequence');
      await sleep(500);
      await key('Space', ' ', 32);
      await pressUntil(async () => {
        const x = await daySnapshot();
        return x?.sheet?.visible && x.sheet.options.length === 2 ? x : null;
      }, 'day 9 sub sheet');
      await key('Digit1', '1', 49);
      await pressUntil(async () => {
        const x = await daySnapshot();
        return x?.phase === 'night' ? x : null;
      }, 'day 9 night');
    } else {
      await run('window.__day.skipMorning()');
      if (day === 10) {
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.consequence?.visible ? x : null;
        }, 'day 10 hospital shot');
        await sleep(500);
        await key('Space', ' ', 32);
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.sheet?.visible && x.sheet.options.length === 4 ? x : null;
        }, 'day 10 main sheet');
        await key('Digit1', '1', 49);
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.phase === 'night' ? x : null;
        }, 'day 10 night');
      } else if (day === 11) {
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.route?.visible ? x : null;
        }, 'day 11 route board');
        await sleep(500);
        await shot('act3-day11-route.png');
        await key('Digit4', '4', 52);
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.sheet?.visible && x.sheet.options.length === 2 ? x : null;
        }, 'day 11 prep sheet');
        await key('Digit1', '1', 49);
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.phase === 'night' ? x : null;
        }, 'day 11 night');
      } else if (day === 12) {
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.sheet?.visible && x.sheet.options.length === 3 ? x : null;
        }, 'day 12 action sheet');
        await key('Digit1', '1', 49);
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.phase === 'night' ? x : null;
        }, 'day 12 night');
      } else if (day === 13) {
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.sheet?.visible && x.sheet.options.length === 5 ? x : null;
        }, 'day 13 last night sheet');
        await key('Digit3', '3', 51);
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.sheet?.visible && x.sheet.options.length === 3 ? x : null;
        }, 'day 13 call sheet');
        await key('Digit3', '3', 51);
        await pressUntil(async () => {
          const x = await daySnapshot();
          return x?.phase === 'night' ? x : null;
        }, 'day 13 night');
      }
    }

    // 夜间字幕 → 日结 → 下一张地图。
    await pressUntil(async () => {
      const x = await daySnapshot();
      return x?.phase === 'dayEnd' ? x : null;
    }, `day ${day} dayEnd`);
    await sleep(700);
    await key('Space', ' ', 32);
    await waitIdle();
  }

  // 第 14 天：晨报 → 最后一份头版 → 结局。
  await waitFor(async () => {
    const m = await mapSnapshot();
    return m?.phase === 'ready' ? m : null;
  }, 'day 14 map');
  await waitIdle();
  await click(240, 150);
  await waitFor(async () => {
    const x = await daySnapshot();
    return x?.day === 14 && x?.phase === 'news' ? x : null;
  }, 'day 14 news');
  await waitIdle();
  await sleep(700);
  const d14news = await daySnapshot();
  if (d14news.news.headline !== '解冻前一日') {
    throw new Error(`day 14 headline wrong: ${d14news.news.headline}`);
  }
  await click(240, 150);
  await waitFor(async () => {
    const x = await daySnapshot();
    return x?.phase === 'final' && x?.sheet?.visible ? x : null;
  }, 'day 14 final sheet');
  await sleep(400);
  await shot('act3-day14-final.png');
  await key('Digit1', '1', 49);
  await waitFor(async () => {
    const x = await daySnapshot();
    return x?.consequence?.visible ? x : null;
  }, 'day 14 consequence');
  await sleep(600);
  await key('Space', ' ', 32);
  const end = await pressUntil(async () => {
    const x = await daySnapshot();
    return x?.ending?.visible ? x : null;
  }, 'ending screen');
  await sleep(900);
  await shot('act3-ending.png');
  await key('Space', ' ', 32);
  await sleep(500);
  await shot('act3-ending-2.png');

  const game = await gameSnapshot();
  const errors = await run('window.__errors ?? []');
  const missing = await run('window.__bitmapText?.missing?.() ?? []');
  if (game.ending !== 'truth') throw new Error(`ending should be truth, got ${game.ending}`);
  if (end.ending?.endingId !== 'truth') throw new Error(`ending screen should be truth, got ${end.ending?.endingId}`);
  if (errors.length) throw new Error(`console errors: ${JSON.stringify(errors)}`);
  if (missing.length) throw new Error(`missing glyphs: ${JSON.stringify(missing)}`);

  console.log('maps', JSON.stringify(maps));
  console.log('days', JSON.stringify(days));
  console.log('day9', JSON.stringify((await gameSnapshot()).choices));
  console.log('path', game.path, 'ending', game.ending, 'stock', game.foodDays, game.coalDays, game.ammoDays);
  console.log('errors', errors, 'missing', missing);
  console.log('PASS act3 truth route');
} finally {
  chrome.kill();
}
