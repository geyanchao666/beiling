// 长驱动共用：从情报夹第一页走到响铃（四页 → 特殊事件 → 结果）。
// 只做真实点击；座标与游戏 480×270 逻辑坐标一致。

/**
 * @param {{
 *   day: number,
 *   tag: string,
 *   snap: () => Promise<any>,
 *   click: (x: number, y: number) => Promise<void>,
 *   key: (code: string, keyName: string, keyCode: number) => Promise<void>,
 *   sleep: (ms: number) => Promise<void>,
 *   shot?: (name: string) => Promise<void>,
 *   pickIndex?: number,
 *   log?: (...args: any[]) => void,
 * }} opts
 */
export async function crossIntelAndSpecial({
  day, tag, snap, click, key, sleep, shot, pickIndex = 0, log = () => {},
}) {
  let s = await snap();
  if (s?.phase !== 'intel' || !s.intel?.visible) {
    throw new Error(`${tag}: intel folder missing, phase=${s?.phase}`);
  }
  if (s.intel.page !== 0 || s.intel.kind !== 'briefing') {
    throw new Error(`${tag}: intel should open on briefing: ${JSON.stringify(s.intel)}`);
  }
  if (s.intel.echo < 1) throw new Error(`${tag}: briefing echo missing`);
  log(`${tag} intel`, JSON.stringify(s.intel));
  await sleep(350);
  if (shot) await shot(`${tag}-0b-intel-briefing.png`);

  for (let page = 1; page <= 3; page += 1) {
    await click(240, 150);
    await sleep(350);
    s = await snap();
    if (s.intel?.page !== page) {
      throw new Error(`${tag}: intel page ${page} missing: ${JSON.stringify(s.intel)}`);
    }
  }
  if (s.intel.photoLoaded !== true) throw new Error(`${tag}: intel photo did not decode`);
  if (shot) await shot(`${tag}-0c-intel-photo.png`);

  await key('Escape', 'Escape', 27);
  await sleep(500);
  s = await snap();
  if (s?.phase !== 'specialIntro') {
    throw new Error(`${tag}: expected specialIntro, got ${s?.phase}`);
  }
  log(`${tag} special intro`, JSON.stringify(s.subtitle));
  if (shot) await shot(`${tag}-0d-special-intro.png`);

  for (let i = 0; i < 6; i += 1) {
    if (s.phase === 'special') break;
    await click(240, 150);
    await sleep(220);
    s = await snap();
  }
  if (s?.phase !== 'special' || !s.sheet?.visible) {
    throw new Error(`${tag}: special sheet missing: ${JSON.stringify(s?.sheet)}`);
  }
  if (s.sheet.options.length < 2 || s.sheet.options.length > 3) {
    throw new Error(`${tag}: special options count ${s.sheet.options.length}`);
  }
  log(`${tag} special sheet`, JSON.stringify(s.sheet));
  if (shot) await shot(`${tag}-0e-special-sheet.png`);

  await click(240, 176 + pickIndex * 28);
  await sleep(400);
  s = await snap();
  if (s?.phase !== 'specialAfter') {
    throw new Error(`${tag}: expected specialAfter, got ${s?.phase}`);
  }
  const micro = s.choices?.[`micro${day}`];
  if (!micro) throw new Error(`${tag}: micro${day} not recorded`);
  log(`${tag} special result`, micro, JSON.stringify(s.subtitle));
  if (shot) await shot(`${tag}-0f-special-result.png`);

  for (let i = 0; i < 6; i += 1) {
    if (s.phase === 'ringing') break;
    await click(240, 150);
    await sleep(220);
    s = await snap();
  }
  if (s?.phase !== 'ringing') {
    throw new Error(`${tag}: expected ringing after special, got ${s?.phase}`);
  }
  return s;
}
