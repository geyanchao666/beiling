// 第三幕总验收：状态分支 + 真相线全流程 + 三条路线流程 + 七个结局画面。
import { spawnSync } from 'node:child_process';

const STEPS = [
  ['第三幕全分支状态', 'tools/test-act3-choices.mjs'],
  ['第三幕结局状态', 'tools/test-act3-endings.mjs'],
  ['真相线第 9→14 天', 'tools/drive-act3.mjs'],
  ['自治/撤城/守城路线', 'tools/drive-act3-routes.mjs'],
  ['七个结局画面', 'tools/drive-act3-endings.mjs'],
];

let failed = 0;
for (const [label, file] of STEPS) {
  console.log(`\n=== ${label} · ${file} ===`);
  const result = spawnSync(process.execPath, [file], { stdio: 'inherit' });
  if (result.status !== 0) {
    failed += 1;
    console.error(`FAIL ${label} · exit ${result.status}`);
  } else {
    console.log(`PASS ${label}`);
  }
}

if (failed) {
  console.error(`\ndrive-act3-all FAIL: ${failed}/${STEPS.length}`);
  process.exit(1);
}
console.log('\ndrive-act3-all PASS: days 9-14, 4 routes, 7 endings');
