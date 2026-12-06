// 静态内容校验：30 天战局总览的结构、条目、字库覆盖。
// 用法：node tools/validate-content.mjs
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIEGE_DAYS } from '../src/ui/SiegeTimeline.js';
import { NEWS_BY_DAY } from '../src/data/news.js';
import { CONSEQUENCE_IMAGES } from '../src/art/CinematicArt.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const errors = [];

if (SIEGE_DAYS.length !== 30) errors.push(`siege entries: ${SIEGE_DAYS.length}, expected 30`);

const days = SIEGE_DAYS.map((entry) => entry.siegeDay);
for (let i = 0; i < days.length; i += 1) {
  if (days[i] !== i + 1) errors.push(`siege day order broken at index ${i}: ${days[i]}`);
}

const background = SIEGE_DAYS.filter((entry) => entry.siegeDay <= 16);
const playable = SIEGE_DAYS.filter((entry) => entry.siegeDay >= 17);
if (background.length !== 16) errors.push(`background days: ${background.length}, expected 16`);
if (playable.length !== 14) errors.push(`playable days: ${playable.length}, expected 14`);

for (const [from, to] of [[1, 4], [5, 8], [9, 12], [13, 16]]) {
  const count = background.filter((entry) => entry.siegeDay >= from && entry.siegeDay <= to).length;
  if (count !== 4) errors.push(`background segment ${from}-${to}: ${count} entries, expected 4`);
}

for (let i = 0; i < playable.length; i += 1) {
  if (playable[i].gameDay !== i + 1) {
    errors.push(`playable game day at siege ${playable[i].siegeDay}: ${playable[i].gameDay}, expected ${i + 1}`);
  }
}

for (const entry of SIEGE_DAYS) {
  if (!entry.text || !entry.phase) errors.push(`siege ${entry.siegeDay}: empty text/phase`);
  if (entry.siegeDay >= 17 && entry.gameDay === null) errors.push(`siege ${entry.siegeDay}: playable day without gameDay`);
  if (entry.siegeDay <= 16 && entry.gameDay !== null) errors.push(`siege ${entry.siegeDay}: background day has gameDay`);
}

// 文案里不能出现“第 15 个可玩日”这种把背景日当可玩日的说法。
const blob = JSON.stringify(SIEGE_DAYS);
if (blob.includes('第 15 个可玩日') || blob.includes('可玩第 15')) {
  errors.push('timeline mentions a 15th playable day');
}

const timelineUi = [
  '战局总览', '围城第 1–30 天 · 只读', '收起 Esc', '← → 查看 · Esc 收起',
  '合围', '炮击', '援军', '断粮', '你在城里 17–30',
  '今天', '背景', '可玩第', '游戏第', '围城第', '天',
  '这一天的结果由前面的选择决定', '只在这里和电话里交代',
  '前十六天在消耗。这十四天由你走。',
  '前十六天在消耗。第 17 天，你接到最后十四天。',
  '北岭', '南门', '北线',
];
const newsUi = [];
for (const day of Object.values(NEWS_BY_DAY)) {
  for (const item of day.world) newsUi.push(item.label, item.text);
  newsUi.push(day.letter.label, day.letter.text);
}

// 每个选择都必须有后果图：57 个键（含第 4/5 天、第 6–8 天、第 9–14 天、主页与七结局），480×270 PNG。
const expectedConsequences = [
  'opening-hope', 'opening-partial', 'opening-silent',
  'ration-truth', 'ration-adjust', 'ration-old',
  'coal-hospital', 'coal-garrison', 'coal-workers', 'coal-split',
  'defense-south', 'defense-hold', 'defense-counter-win', 'defense-counter-lose',
  'crowd-leaflet',
  'day4-suppress', 'day4-requisition', 'day4-publish-debunk',
  'day4-publish-original', 'day4-publish-investigate',
  'press', 'hospital',
  'white-flag', 'day6-relief', 'day6-negotiate', 'day6-han', 'day6-both',
  'two-headlines',
  'day7-truth', 'day7-iron', 'day7-fold',
  'safe-conditions',
  'day8-negotiate', 'day8-refuse', 'day8-pressure',
  'day9-public', 'day9-deny', 'day9-sacrifice',
  'day10-medicine', 'day10-ceasefire', 'day10-evacuate',
  'day11-hold', 'day11-autonomy', 'day11-evac', 'day11-truth',
  'day12-tunnel', 'day12-broadcast',
  'day13-lastnight', 'day14-dawn',
  'title-bg',
  'ending-mutiny', 'ending-truth', 'ending-autonomy', 'ending-evac',
  'ending-hold', 'ending-east', 'ending-silence',
];
const consequenceKeys = Object.keys(CONSEQUENCE_IMAGES);
for (const key of expectedConsequences) {
  if (!consequenceKeys.includes(key)) errors.push(`consequence map missing: ${key}`);
}
for (const key of consequenceKeys) {
  if (!expectedConsequences.includes(key)) errors.push(`consequence map has extra: ${key}`);
  const src = CONSEQUENCE_IMAGES[key];
  try {
    const buf = readFileSync(join(ROOT, src));
    const isPng = buf.length > 24 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const w = isPng ? buf.readUInt32BE(16) : 0;
    const h = isPng ? buf.readUInt32BE(20) : 0;
    if (!isPng) errors.push(`consequence ${key}: not a PNG (${src})`);
    else if (w !== 480 || h !== 270) errors.push(`consequence ${key}: ${w}x${h}, expected 480x270`);
  } catch {
    errors.push(`consequence ${key}: missing ${src}`);
  }
}

for (const size of ['12', '8']) {
  const atlas = JSON.parse(readFileSync(new URL(`../assets/fonts/fusion-${size}-atlas.json`, import.meta.url), 'utf8'));
  const missing = new Set();
  const check = (text) => {
    for (const ch of Array.from(text)) if (!atlas.glyphs[ch]) missing.add(ch);
  };
  for (const entry of SIEGE_DAYS) check(entry.text + entry.phase);
  for (const text of timelineUi) check(text);
  for (const text of newsUi) check(text);
  if (missing.size) errors.push(`${size}px atlas missing: ${[...missing].join(' ')}`);
}

if (errors.length) {
  console.error('validate-content FAILED');
  for (const error of errors) console.error('-', error);
  process.exit(1);
}
console.log(`validate-content PASS: ${background.length} background + ${playable.length} playable = ${SIEGE_DAYS.length}`);
