// 把序幕台词导出成 Python 好读的 JSON；文本仍以 src/data/introDialogue.js 为唯一来源。
import { writeFile } from 'node:fs/promises';
import { INTRO_LINES } from '../../src/data/introDialogue.js';

const out = new URL('./lines.json', import.meta.url);
await writeFile(out, JSON.stringify(INTRO_LINES, null, 2) + '\n', 'utf8');
console.log(`wrote ${INTRO_LINES.length} lines -> ${out.pathname}`);
