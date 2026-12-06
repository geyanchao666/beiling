// 路线/结局不变性检查。
// 用法：
//   node tools/check-route-invariance.mjs --capture   // 改动前保存基线
//   node tools/check-route-invariance.mjs             // 改动后对比
//
// 固定跑一遍第 1–5 天选择，比较改动前后的快照。基线只要求“旧字段完全一致”，
// 允许新增 choices/flags 键；但任何旧字段变化都会失败。
import { GameState } from '../src/game/GameState.js';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASELINE = join(ROOT, '.task', 'baseline', 'route-baseline.json');
const SEQUENCE = [
  ['opening', 'hope'],
  ['micro1', 'go-south'],
  ['ration', 'truth'],
  ['coal', 'workers'],
  ['micro2', 'send-station'],
  ['defense', 'counter'],
  ['micro3', 'labor'],
  ['day4', 'publish', 'original'],
  ['micro4', 'seize-cart'],
  ['coal5', 'split'],
  ['press', 'editorial'],
  ['micro5', 'wait-coal'],
];

function playRoute() {
  const s = new GameState();
  s.applyOpeningChoice('hope');
  s.applyMicroChoice(1, 'go-south');
  s.advanceDay(); // 第 2 天
  s.applyRationChoice('truth');
  s.applyCoalChoice('workers');
  s.applyMicroChoice(2, 'send-station');
  s.advanceDay(); // 第 3 天
  s.applyDefenseChoice('counter');
  s.applyMicroChoice(3, 'labor');
  s.advanceDay(); // 第 4 天
  s.applyDay4Choice('publish', 'original');
  s.applyMicroChoice(4, 'seize-cart');
  s.advanceDay(); // 第 5 天
  s.applyCoal5Choice('split');
  s.applyPressChoice('editorial');
  s.applyMicroChoice(5, 'wait-coal');
  s.advanceDay(); // 第 6 天，与第一幕存档点同一时点
  return s;
}

function compareSubset(expected, actual, path = 'snapshot') {
  const errors = [];
  if (expected === null || typeof expected !== 'object') {
    if (expected !== actual) errors.push(`${path}: ${JSON.stringify(expected)} -> ${JSON.stringify(actual)}`);
    return errors;
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || expected.length !== actual.length) {
      errors.push(`${path}: array shape changed`);
      return errors;
    }
    expected.forEach((value, index) => errors.push(...compareSubset(value, actual[index], `${path}[${index}]`)));
    return errors;
  }
  if (actual === null || typeof actual !== 'object') {
    errors.push(`${path}: object -> ${JSON.stringify(actual)}`);
    return errors;
  }
  for (const [key, value] of Object.entries(expected)) {
    if (!(key in actual)) errors.push(`${path}.${key}: missing`);
    else errors.push(...compareSubset(value, actual[key], `${path}.${key}`));
  }
  return errors;
}

function scanKnowledgeReferences() {
  const allow = new Set([
    'src/game/GameState.js',
    'src/scene/DayScene.js',
    'src/scene/Act3Scene.js',
    'src/ui/IntelFolder.js',
    'src/ui/ClueBoard.js',
    'tools/test-act2-effects.mjs',
    'tools/check-route-invariance.mjs',
  ]);
  const errors = [];
  for (const base of ['src', 'tools']) {
    const dir = join(ROOT, base);
    if (!existsSync(dir)) continue;
    for (const file of readdirSync(dir, { recursive: true })) {
      const abs = join(dir, file);
      if (!['.js', '.mjs'].includes(extname(abs))) continue;
      const rel = relative(ROOT, abs).replaceAll('\\', '/');
      if (rel === 'tools/check-route-invariance.mjs') continue;
      const text = readFileSync(abs, 'utf8');
      if (!/\bknowledge\s*\(/.test(text)) continue;
      if (/simulate|ending|route/i.test(rel)) {
        errors.push(`knowledge() referenced by route/ending file: ${rel}`);
      } else if (!allow.has(rel)) {
        errors.push(`knowledge() referenced outside display allowlist: ${rel}`);
      }
    }
  }
  return errors;
}

const s = playRoute();
const snap = s.snapshot();

if (process.argv.includes('--capture')) {
  mkdirSync(dirname(BASELINE), { recursive: true });
  writeFileSync(BASELINE, `${JSON.stringify({ version: 1, sequence: SEQUENCE, snapshot: snap }, null, 2)}\n`);
  console.log(`captured ${relative(ROOT, BASELINE).replaceAll('\\', '/')} day=${snap.day} food=${snap.foodDays} coal=${snap.coalDays} ammo=${snap.ammoDays}`);
  process.exit(0);
}

const errors = [];
if (!existsSync(BASELINE)) {
  console.error('FAIL baseline missing; run --capture before changing GameState');
  process.exit(1);
}
const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
errors.push(...compareSubset(baseline.snapshot, snap));

if (typeof s.knowledge === 'function') {
  const before = JSON.stringify(s.snapshot());
  const first = s.knowledge();
  const second = s.knowledge();
  const after = JSON.stringify(s.snapshot());
  if (before !== after) errors.push('knowledge() mutated GameState');
  if (JSON.stringify(first) !== JSON.stringify(second)) errors.push('knowledge() is not deterministic');
  if (!first || typeof first !== 'object') errors.push('knowledge() did not return an object');
}
errors.push(...scanKnowledgeReferences());

if (errors.length) {
  console.error(`FAIL route invariance: ${errors.length}`);
  for (const error of errors.slice(0, 20)) console.error(`- ${error}`);
  process.exit(1);
}
console.log(`PASS route invariance: day=${snap.day} food=${snap.foodDays} coal=${snap.coalDays} ammo=${snap.ammoDays}; knowledge() display-only`);
