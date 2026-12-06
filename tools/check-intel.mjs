// 情报数据检查：结构、五类简报、南边 03、分支回响、新增字数、节拍数、字库覆盖。
// 用法：node tools/check-intel.mjs [--day 2]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { INTEL_BY_DAY } from '../src/data/intel.js';
import { CONSEQUENCE_IMAGES } from '../src/art/CinematicArt.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const EXPECTED_DAYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
const REQUIRED_SECTIONS = ['enemy', 'cipher', 'army', 'relief', 'supply', 'mood'];
const MIN_CHARS = 800;
const MIN_BEATS = 8;

/** 第 2 天要回响第 1 天头版三档；后续天在这里补。 */
const ECHO_EXPECT = {
  2: [{ from: 'opening', keys: ['hope', 'partial', 'silent'] }],
  3: [
    { from: 'ration', keys: ['truth', 'adjust', 'old'] },
    { from: 'coal', keys: ['hospital', 'garrison', 'workers', 'split'] },
  ],
  4: [{ from: 'defense', keys: ['south', 'hold', 'counter'] }],
  5: [{ from: 'day4', keys: ['suppress', 'requisition', 'publish-debunk', 'publish-original', 'publish-investigate'] }],
  6: [
    { from: 'coal5', keys: ['hospital', 'garrison', 'workers', 'split'] },
    { from: 'press', keys: ['official', 'editorial', 'leak', 'seize'] },
  ],
  7: [
    { from: 'day6', keys: ['relief', 'negotiate', 'han', 'both'] },
    { from: 'messenger6', keys: ['release', 'detain', 'kill'] },
  ],
  8: [{ from: 'day7', keys: ['truth', 'iron', 'fold'] }],
  9: [{ from: 'day8', keys: ['negotiate', 'refuse', 'pressure'] }],
  10: [{ from: 'day9', keys: ['public', 'deny', 'sacrifice'] }],
  11: [{ from: 'day10', keys: ['medicine', 'ceasefire', 'garrison', 'evacuate'] }],
  12: [{ from: 'day11', keys: ['hold', 'autonomy', 'evac', 'truth'] }],
  13: [{ from: 'day12', keys: ['hold', 'autonomy', 'evac', 'truth'] }],
};

const args = process.argv.slice(2);
const dayAt = args.indexOf('--day');
const onlyDay = dayAt >= 0 ? Number(args[dayAt + 1]) : null;
const days = onlyDay ? [onlyDay] : EXPECTED_DAYS;
if (onlyDay !== null && !Number.isInteger(onlyDay)) {
  console.error('--day 需要一个整数');
  process.exit(2);
}

const atlases = ['12', '8'].map((size) => JSON.parse(
  readFileSync(join(ROOT, `assets/fonts/fusion-${size}-atlas.json`), 'utf8'),
));
const missingGlyphs = new Set();
const errors = [];

/** @param {string} value */
function checkGlyphs(value) {
  for (const ch of Array.from(value)) {
    if (ch === '\n' || ch === ' ') continue;
    if (!atlases[0].glyphs[ch] || !atlases[1].glyphs[ch]) missingGlyphs.add(ch);
  }
}

/** @param {unknown} value @param {Set<string>} out */
function collectStrings(value, out = new Set()) {
  if (typeof value === 'string') {
    out.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectStrings(item, out);
  }
  return out;
}

/** @param {Set<string>} strings */
function hanCount(strings) {
  let count = 0;
  for (const text of strings) {
    for (const ch of text) if (/[㐀-鿿]/.test(ch)) count += 1;
  }
  return count;
}

for (const day of days) {
  const data = INTEL_BY_DAY[day];
  const label = `day ${day}`;
  if (!data) {
    errors.push(`${label}: missing INTEL_BY_DAY entry`);
    continue;
  }
  if (data.day !== day || data.siegeDay !== 16 + day || data.daysToThaw !== 15 - day) {
    errors.push(`${label}: day/siegeDay/daysToThaw mismatch`);
  }

  const sections = data.briefing?.sections ?? [];
  for (const id of REQUIRED_SECTIONS) {
    if (!sections.some((section) => section.id === id && section.lines?.length)) {
      errors.push(`${label}: briefing missing section ${id}`);
    }
  }
  for (const section of sections) {
    if (!section.label || !section.lines?.length) errors.push(`${label}: empty briefing section`);
    for (const line of section.lines ?? []) checkGlyphs(line);
  }
  if (!data.briefing?.header || !data.briefing?.subheader) {
    errors.push(`${label}: briefing header/subheader missing`);
  }
  const secrecy = data.briefing?.secrecy;
  // 第 1–5 天是第二幕之前，情报夹还没有“知情者”这一层；第 6 天起必填。
  if (day >= 6 && (!secrecy?.label || !secrecy?.text)) {
    errors.push(`${label}: briefing secrecy (知情/公开度) missing`);
  } else if (secrecy) {
    checkGlyphs(secrecy.label);
    checkGlyphs(secrecy.text);
  }

  const allStrings = [...collectStrings(data)];
  const allText = allStrings.join('\n');
  if (!allText.includes('南边 03')) errors.push(`${label}: missing 南边 03 cipher`);

  const pages = data.file?.pages ?? [];
  if (pages.length !== 2) errors.push(`${label}: investigation file must have 2 pages, got ${pages.length}`);
  for (const page of pages) {
    if (!page.label || !page.lines?.length) errors.push(`${label}: empty investigation page`);
    for (const line of page.lines ?? []) checkGlyphs(line);
  }
  const photo = data.file?.photo;
  if (!photo?.key || !photo?.caption) errors.push(`${label}: photo key/caption missing`);
  else if (!CONSEQUENCE_IMAGES[photo.key]) errors.push(`${label}: photo key not in consequence map: ${photo.key}`);
  else checkGlyphs(photo.caption);
  if (data.file?.title) checkGlyphs(data.file.title);
  if (data.file?.redaction) checkGlyphs(data.file.redaction);

  const special = data.special;
  const options = special?.options ?? [];
  if (options.length < 2 || options.length > 3) {
    errors.push(`${label}: special event needs 2-3 options, got ${options.length}`);
  }
  if (!special?.intro?.length) errors.push(`${label}: special intro missing`);
  for (const line of special?.intro ?? []) checkGlyphs(line);
  if (!special?.question) errors.push(`${label}: special question missing`);
  else checkGlyphs(special.question);
  const optionIds = new Set();
  for (const option of options) {
    if (!option.id || !option.label || optionIds.has(option.id)) errors.push(`${label}: bad/duplicate option id`);
    optionIds.add(option.id);
    const result = special?.results?.[option.id];
    if (!result?.lines?.length) errors.push(`${label}: option ${option.id} missing result lines`);
    for (const line of result?.lines ?? []) checkGlyphs(line);
    if (!data.night?.variants?.[option.id]?.length) errors.push(`${label}: option ${option.id} missing night variant`);
    for (const line of data.night?.variants?.[option.id] ?? []) checkGlyphs(line);
  }
  if (!data.night?.common?.length) errors.push(`${label}: night common lines missing`);
  for (const line of data.night?.common ?? []) checkGlyphs(line);

  for (const expectation of ECHO_EXPECT[day] ?? []) {
    const echo = (data.echoes ?? []).find((item) => item.from === expectation.from);
    if (!echo) {
      errors.push(`${label}: missing echo from ${expectation.from}`);
      continue;
    }
    for (const key of expectation.keys) {
      if (!echo.lines?.[key]?.length) errors.push(`${label}: echo ${expectation.from}.${key} missing`);
      for (const line of echo.lines?.[key] ?? []) checkGlyphs(line);
    }
  }

  const chars = hanCount(new Set(allStrings));
  const pageCount = 1 + pages.length + (photo?.key ? 1 : 0);
  const echoBranches = (data.echoes ?? []).reduce(
    (sum, echo) => sum + Object.keys(echo.lines ?? {}).length,
    0,
  );
  // 六段简报各算一个节拍；调查每页、照片、特殊事件、夜间收束、回响分支各算一个。
  const beatCount = sections.length + pages.length + (photo?.key ? 1 : 0)
    + (special ? 1 : 0) + (data.night ? 1 : 0) + echoBranches
    + (secrecy ? 1 : 0);

  console.log(`${label}: chars=${chars} pages=${pageCount} echoes=${echoBranches} beats=${beatCount}`);
  if (chars < MIN_CHARS) errors.push(`${label}: ${chars} chars < ${MIN_CHARS}`);
  if (beatCount < MIN_BEATS) errors.push(`${label}: ${beatCount} beats < ${MIN_BEATS}`);
}

if (missingGlyphs.size) {
  errors.push(`missing glyphs: ${[...missingGlyphs].join(' ')}`);
}

if (errors.length) {
  console.error('check-intel FAILED');
  for (const error of errors) console.error('-', error);
  process.exit(1);
}

console.log(`check-intel PASS: ${days.join(', ')}`);
