// 证明过场不是“会推镜的幻灯片”：
// 跳到每一段，隔 0.55 秒抓两帧 480×270 像素，统计指定区域里真正变化的像素。
// 胶片颗粒是低对比噪声，阈值 45 会把它过滤掉；人、灯、烟、箭头会留下大量差异。
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5173/?cinematic=1';
const PORT = 9463;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), 'beiling-motion-'));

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

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
  });
  await sleep(2200);
  await run('document.fonts.ready');
  await sleep(400);

  const kind = await run('window.__introKind');
  if (kind !== 'cinematic') throw new Error(`expected cinematic, got ${kind}`);

  // 页面内抓帧/比较：只回传计数，不把 50 万字节拉回 Node。
  await run(`
    window.__motionGrab = () => {
      const src = document.getElementById('stage');
      if (!src) return false;
      const off = document.createElement('canvas');
      off.width = 480; off.height = 270;
      const g = off.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      g.drawImage(src, 0, 0, 480, 270);
      window.__motionA = g.getImageData(0, 0, 480, 270).data;
      return true;
    };
    window.__motionDiff = (regions) => {
      const src = document.getElementById('stage');
      const off = document.createElement('canvas');
      off.width = 480; off.height = 270;
      const g = off.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      g.drawImage(src, 0, 0, 480, 270);
      const b = g.getImageData(0, 0, 480, 270).data;
      const a = window.__motionA;
      const out = {};
      for (const r of regions) {
        let n = 0;
        for (let y = r.y; y < r.y + r.h; y += 1) {
          for (let x = r.x; x < r.x + r.w; x += 1) {
            const i = (y * 480 + x) * 4;
            const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
            if (d > 45) n += 1;
          }
        }
        out[r.name] = n;
      }
      return out;
    };
  `);

  const checks = [
    {
      shot: 'trench', index: 0, wait: 900,
      regions: [{ name: 'trench 两人/雪/炭火', x: 110, y: 45, w: 260, h: 170, min: 60 }],
    },
    {
      shot: 'trenchClose', index: 1, wait: 900,
      regions: [{ name: 'trenchClose 近景呼吸', x: 130, y: 45, w: 260, h: 170, min: 60 }],
    },
    {
      shot: 'city', index: 2, wait: 1200,
      regions: [{ name: 'city 巡逻/旗帜/探照灯', x: 0, y: 30, w: 300, h: 220, min: 120 }],
    },
    {
      shot: 'ration', index: 3, wait: 900,
      regions: [{ name: 'ration 队列/雪/铺子灯', x: 0, y: 40, w: 300, h: 190, min: 100 }],
    },
    {
      shot: 'press', index: 4, wait: 3400,
      regions: [{ name: 'press 压印', x: 230, y: 110, w: 170, h: 130, min: 180 }],
    },
    {
      shot: 'hospital', index: 5, wait: 900,
      regions: [{ name: 'hospital 走动的勤务兵/灯', x: 200, y: 146, w: 120, h: 38, min: 30 }],
    },
    {
      shot: 'street', index: 6, wait: 2600,
      regions: [{ name: 'street 行军纵队', x: 200, y: 190, w: 280, h: 55, min: 260 }],
    },
    {
      shot: 'rail', index: 7, wait: 1800,
      regions: [
        { name: 'rail 火光/烟', x: 180, y: 55, w: 270, h: 150, min: 120 },
        { name: 'rail 回撤士兵', x: 330, y: 190, w: 140, h: 55, min: 40 },
      ],
    },
    {
      shot: 'map', index: 8, wait: 1200,
      regions: [{ name: 'map 推进箭头', x: 340, y: 110, w: 130, h: 80, min: 25 }],
    },
    {
      shot: 'trenchEnd', index: 9, wait: 900,
      regions: [{ name: 'trenchEnd 回壕/雪', x: 110, y: 45, w: 260, h: 170, min: 60 }],
    },
    {
      shot: 'brief', index: 10, wait: 1400,
      regions: [{ name: 'brief 铅笔手', x: 260, y: 140, w: 190, h: 90, min: 80 }],
    },
    {
      shot: 'office', index: 11, wait: 1800,
      regions: [
        { name: 'office 窗外探照灯/雪', x: 130, y: 60, w: 220, h: 120, min: 120 },
        { name: 'office 响铃电话', x: 95, y: 185, w: 75, h: 50, min: 20 },
      ],
    },
  ];

  let failed = 0;
  for (const c of checks) {
    await run(`window.__intro.jump(${c.index})`);
    await sleep(c.wait);
    await run('window.__motionGrab()');
    await sleep(550);
    const out = await run(`window.__motionDiff(${JSON.stringify(c.regions)})`);
    for (const r of c.regions) {
      const ok = out[r.name] >= r.min;
      if (!ok) failed += 1;
      console.log(`${ok ? 'PASS' : 'FAIL'} ${r.name}: ${out[r.name]} px (min ${r.min})`);
    }
  }

  const errors = await run('window.__errors');
  console.log('errors', JSON.stringify(errors));
  if (errors.length) failed += 1;
  if (failed > 0) process.exitCode = 1;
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
