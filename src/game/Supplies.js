// @ts-check

/**
 * 桌面城图 + 每日物资分配。
 *
 * 这里只做纯计算：每天能发多少、四个地区各要多少、分完之后
 * 信任/秩序/物资/阵营怎么变。真正写回 GameState 的是
 * GameState.applyAllocation()，UI 只负责把数字摆出来。
 *
 * 口径：
 * - 库存以“天”计；每天可发份额是当天已进城的那一车，不是把库存搬空。
 * - 4 份 = 1 天。每天满额是粮 6 份、煤 6 份、弹 4 份。
 * - 四个地区的最低需求加起来正好等于满额：粮 6、煤 6、弹 4。
 *   因此给一个地区多一份，就一定有另一个地区少一份。
 * - 库存低于 3 天时，当天能发的份额跟着变少；缺口会被真实结算。
 */

export const SUPPLY_RESOURCES = /** @type {const} */ (['food', 'coal', 'ammo']);
export const UNITS_PER_DAY = 4;

export const RESOURCE_INFO = Object.freeze({
  food: { label: '粮', unit: '份', needKey: 'food' },
  coal: { label: '煤', unit: '份', needKey: 'coal' },
  ammo: { label: '弹', unit: '份', needKey: 'ammo' },
});

/**
 * @typedef {'food'|'coal'|'ammo'} SupplyResource
 * @typedef {{ food: number, coal: number, ammo: number }} SupplyTriple
 * @typedef {{ id: string, label: string, short: string, image: string, needs: SupplyTriple,
 *   weight: SupplyTriple, stats: Record<string, number>, factions: Record<string, number>,
 *   x: number, y: number, w: number, h: number, blurb: string }} SupplyRegion
 */

/** @type {SupplyRegion[]} */
export const SUPPLY_REGIONS = [
  {
    id: 'hospital',
    label: '医院',
    short: '医院',
    image: 'hospital',
    needs: { food: 2, coal: 2, ammo: 0 },
    // 粮和煤对医院同等重要；弹药需求为 0，权重不参与。
    weight: { food: 0.55, coal: 0.45, ammo: 0 },
    stats: { trust: 3, order: 1 },
    factions: { relief: 3, workers: 1 },
    x: 56,
    y: 96,
    w: 86,
    h: 58,
    blurb: '走廊、手术室、产房',
  },
  {
    id: 'streets',
    label: '街道',
    short: '街道',
    image: 'ration',
    needs: { food: 2, coal: 1, ammo: 0 },
    weight: { food: 0.65, coal: 0.35, ammo: 0 },
    stats: { trust: 3, order: 3 },
    factions: { workers: 2, council: 1 },
    x: 178,
    y: 146,
    w: 104,
    h: 54,
    blurb: '配给队、桥下、钟楼',
  },
  {
    id: 'front',
    label: '前线',
    short: '前线',
    image: 'defense-south',
    needs: { food: 1, coal: 1, ammo: 3 },
    weight: { food: 0.2, coal: 0.2, ammo: 0.6 },
    stats: { order: 4, supply: 1 },
    factions: { garrison: 4 },
    x: 318,
    y: 48,
    w: 92,
    h: 62,
    blurb: '南门、城墙、炮位',
  },
  {
    id: 'city',
    label: '城邦整体',
    short: '城邦',
    image: 'city',
    needs: { food: 1, coal: 2, ammo: 1 },
    weight: { food: 0.2, coal: 0.5, ammo: 0.3 },
    stats: { supply: 3, order: 2 },
    factions: { capital: 2, council: 2 },
    x: 196,
    y: 52,
    w: 104,
    h: 56,
    blurb: '水泵、调车场、粮库',
  },
];

export const REGION_BY_ID = Object.freeze(
  Object.fromEntries(SUPPLY_REGIONS.map((region) => [region.id, region])),
);

/** @returns {SupplyTriple} */
export function emptyTriple() {
  return { food: 0, coal: 0, ammo: 0 };
}

/** @returns {Record<string, SupplyTriple>} */
export function emptyDraft() {
  return Object.fromEntries(SUPPLY_REGIONS.map((region) => [region.id, emptyTriple()]));
}

/** @param {number} value @param {number} min @param {number} max */
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** 四地区最低需求合计。 */
export const TOTAL_NEEDS = /** @type {SupplyTriple} */ (
  SUPPLY_RESOURCES.reduce((out, resource) => {
    out[resource] = SUPPLY_REGIONS.reduce((sum, region) => sum + region.needs[resource], 0);
    return out;
  }, emptyTriple())
);

/**
 * 今天能发多少份。库存不是线性搬空：3 天以上发满额，
 * 2 天发 4 份粮 / 4 份煤，1 天发 2 份，0 天发 0。
 * @param {{ foodDays?: number, coalDays?: number, ammoDays?: number }} state
 * @returns {SupplyTriple}
 */
export function dailyIssue(state) {
  return {
    food: clamp(Math.floor((state.foodDays ?? 0) * 2), 0, TOTAL_NEEDS.food),
    coal: clamp(Math.floor((state.coalDays ?? 0) * 2), 0, TOTAL_NEEDS.coal),
    ammo: clamp(Math.floor((state.ammoDays ?? 0) * 2), 0, TOTAL_NEEDS.ammo),
  };
}

/**
 * 把任意草稿夹到合法范围，并给出剩余份额。
 * @param {{ foodDays?: number, coalDays?: number, ammoDays?: number }} state
 * @param {Record<string, Partial<SupplyTriple>>} draft
 */
export function normalizeDraft(state, draft) {
  const issue = dailyIssue(state);
  /** @type {Record<string, SupplyTriple>} */
  const out = emptyDraft();
  for (const region of SUPPLY_REGIONS) {
    for (const resource of SUPPLY_RESOURCES) {
      const raw = Number(draft?.[region.id]?.[resource] ?? 0);
      out[region.id][resource] = clamp(Math.round(Number.isFinite(raw) ? raw : 0), 0, issue[resource]);
    }
  }
  // 超出当天份额时，从城邦开始往回扣，避免 UI 误操作把总量算爆。
  for (const resource of SUPPLY_RESOURCES) {
    const order = ['city', 'streets', 'hospital', 'front'];
    let total = SUPPLY_REGIONS.reduce((sum, region) => sum + out[region.id][resource], 0);
    for (const id of order) {
      if (total <= issue[resource]) break;
      const cut = Math.min(out[id][resource], total - issue[resource]);
      out[id][resource] -= cut;
      total -= cut;
    }
  }
  const totals = resourceTotals(out);
  const leftover = {
    food: issue.food - totals.food,
    coal: issue.coal - totals.coal,
    ammo: issue.ammo - totals.ammo,
  };
  return { issue, draft: out, totals, leftover };
}

/** @param {Record<string, SupplyTriple>} draft */
export function resourceTotals(draft) {
  /** @type {SupplyTriple} */
  const totals = emptyTriple();
  for (const region of SUPPLY_REGIONS) {
    for (const resource of SUPPLY_RESOURCES) {
      totals[resource] += draft?.[region.id]?.[resource] ?? 0;
    }
  }
  return totals;
}

/**
 * 一键按最低需求分配；份额不足时按需求比例取整，余数按小数部分补。
 * 这是给玩家的起点，不是自动决策。
 * @param {{ foodDays?: number, coalDays?: number, ammoDays?: number }} state
 * @returns {{ issue: SupplyTriple, draft: Record<string, SupplyTriple>, totals: SupplyTriple, leftover: SupplyTriple }}
 */
export function autoAllocate(state) {
  const issue = dailyIssue(state);
  /** @type {Record<string, SupplyTriple>} */
  const draft = emptyDraft();
  for (const resource of SUPPLY_RESOURCES) {
    const available = issue[resource];
    const totalNeed = TOTAL_NEEDS[resource];
    if (available <= 0) continue;
    if (available >= totalNeed) {
      for (const region of SUPPLY_REGIONS) draft[region.id][resource] = region.needs[resource];
      continue;
    }
    const rows = SUPPLY_REGIONS
      .filter((region) => region.needs[resource] > 0)
      .map((region) => {
        const exact = (region.needs[resource] * available) / totalNeed;
        return { id: region.id, need: region.needs[resource], base: Math.floor(exact), frac: exact - Math.floor(exact) };
      });
    let used = 0;
    for (const row of rows) {
      draft[row.id][resource] = row.base;
      used += row.base;
    }
    let rest = available - used;
    rows.sort((a, b) => b.frac - a.frac || a.need - b.need);
    for (const row of rows) {
      if (rest <= 0) break;
      if (draft[row.id][resource] < row.need) {
        draft[row.id][resource] += 1;
        rest -= 1;
      }
    }
  }
  const totals = resourceTotals(draft);
  return {
    issue,
    draft,
    totals,
    leftover: {
      food: issue.food - totals.food,
      coal: issue.coal - totals.coal,
      ammo: issue.ammo - totals.ammo,
    },
  };
}

/**
 * 计算分配结果。纯函数，不改 state。
 * @param {{ foodDays?: number, coalDays?: number, ammoDays?: number, stats?: Record<string, number>, factions?: Record<string, number> }} state
 * @param {Record<string, Partial<SupplyTriple>>} inputDraft
 * @param {boolean} ledgerPublic 是否公布实数
 */
export function evaluateAllocation(state, inputDraft, ledgerPublic = true) {
  const normalized = normalizeDraft(state, inputDraft);
  const issue = normalized.issue;
  const draft = normalized.draft;
  // 没分完的份额自动归城邦：仓库不会凭空消失，但也不会自己走到医院。
  const effective = Object.fromEntries(
    SUPPLY_REGIONS.map((region) => [region.id, { ...draft[region.id] }]),
  );
  for (const resource of SUPPLY_RESOURCES) {
    effective.city[resource] += normalized.leftover[resource];
  }

  /** @type {Record<string, number>} */
  const rawStats = {};
  /** @type {Record<string, number>} */
  const rawFactions = {};
  const regions = [];
  for (const region of SUPPLY_REGIONS) {
    let weighted = 0;
    let weightSum = 0;
    let short = 0;
    let extra = 0;
    /** @type {Record<string, number>} */
    const fulfillment = {};
    for (const resource of SUPPLY_RESOURCES) {
      const need = region.needs[resource];
      const amount = effective[region.id][resource];
      if (need <= 0) continue;
      const ratio = amount / need;
      fulfillment[resource] = ratio;
      weighted += ratio * region.weight[resource];
      weightSum += region.weight[resource];
      short += Math.max(0, need - amount);
      extra += Math.max(0, amount - need);
    }
    const score = weightSum ? clamp(weighted / weightSum, 0, 1.3) : 1;
    // 0.75 是“略低于最低需求”的基准线；刚好满足需求给一点正反馈，
    // 缺口按同一系数反向扣，长期短缺会明显改变阵营。
    const delta = score - 0.75;
    for (const [key, coeff] of Object.entries(region.stats)) {
      rawStats[key] = (rawStats[key] ?? 0) + coeff * delta;
    }
    for (const [key, coeff] of Object.entries(region.factions)) {
      rawFactions[key] = (rawFactions[key] ?? 0) + coeff * delta;
    }
    const status = short > 0
      ? (score < 0.45 ? 'critical' : 'short')
      : (score >= 0.95 ? 'full' : 'lean');
    regions.push({
      id: region.id,
      label: region.label,
      shortLabel: region.short,
      image: region.image,
      needs: { ...region.needs },
      alloc: { ...effective[region.id] },
      fulfillment,
      score,
      short,
      extra,
      status,
    });
  }

  // 公布实数：真相和物资调度更顺，但街上会慌；内部掌握相反。
  // 这是从旧“配给令”里保留下来的核心选择，不再单独开一张卡。
  if (ledgerPublic) {
    rawStats.truth = (rawStats.truth ?? 0) + 2;
    rawStats.supply = (rawStats.supply ?? 0) + 1;
    rawStats.trust = (rawStats.trust ?? 0) - 1;
    rawFactions.press = (rawFactions.press ?? 0) + 1;
  } else {
    rawStats.truth = (rawStats.truth ?? 0) - 1;
    rawStats.order = (rawStats.order ?? 0) + 1;
    rawFactions.press = (rawFactions.press ?? 0) - 1;
  }

  /** @type {Record<string, number>} */
  const stats = {};
  for (const [key, value] of Object.entries(rawStats)) {
    const rounded = Math.round(value);
    if (rounded !== 0) stats[key] = rounded;
  }
  /** @type {Record<string, number>} */
  const factions = {};
  for (const [key, value] of Object.entries(rawFactions)) {
    const rounded = Math.round(value);
    if (rounded !== 0) factions[key] = rounded;
  }

  const byId = Object.fromEntries(regions.map((region) => [region.id, region]));
  const flags = {
    lastAllocationPublic: Boolean(ledgerPublic),
    lastHospitalShort: byId.hospital.short > 0,
    lastStreetsShort: byId.streets.short > 0,
    lastFrontShort: byId.front.short > 0,
    lastCityShort: byId.city.short > 0,
  };

  return {
    issue,
    input: draft,
    effective,
    leftover: { ...normalized.leftover },
    totals: normalized.totals,
    regions,
    byId,
    stats,
    factions,
    flags,
    ledgerPublic: Boolean(ledgerPublic),
    coupRiskAdded: 0,
  };
}

/**
 * 分配后的文字回执：每个地区一句，最后一句是账目口径。
 * @param {ReturnType<typeof evaluateAllocation>} result
 * @returns {string[]}
 */
export function feedbackLines(result) {
  const lines = result.regions.map((region) => {
    if (region.short > 0) {
      const tail = region.id === 'hospital'
        ? '走廊的灯提前灭了。'
        : region.id === 'streets'
          ? '配给队还没散，后面的人开始往前挤。'
          : region.id === 'front'
            ? '秦戍把炮表往回收了一格。'
            : '水泵房的电压掉了一档。';
      return `${region.shortLabel}少 ${region.short} 份。${tail}`;
    }
    const extra = region.extra > 0 ? `还多出 ${region.extra} 份。` : '够用到明天。';
    const tail = region.id === 'hospital'
      ? '炉子能烧到天亮。'
      : region.id === 'streets'
        ? '队伍没有乱。'
        : region.id === 'front'
          ? '南门的炮位没有空。'
          : '水泵和调车场都转着。';
    return `${region.shortLabel}：${extra}${tail}`;
  });
  lines.push(result.ledgerPublic
    ? '实数公布了。街上安静了一会儿，然后开始问下一车粮。'
    : '账目压进抽屉。数字没有出门，缺口也没有。');
  return lines;
}

/**
 * 分配预览的一行字：只列变化，不解释。
 * @param {{ stats: Record<string, number>, factions: Record<string, number> }} result
 */
export function previewLine(result) {
  const names = {
    trust: '信任', order: '秩序', supply: '物资', truth: '真相',
    garrison: '守军', workers: '工人', relief: '援军', press: '报馆',
    capital: '首都', council: '商会',
  };
  const parts = [];
  for (const [key, value] of Object.entries(result.stats)) {
    if (value) parts.push(`${names[key] ?? key} ${value > 0 ? '+' : ''}${value}`);
  }
  for (const [key, value] of Object.entries(result.factions)) {
    if (value) parts.push(`${names[key] ?? key} ${value > 0 ? '+' : ''}${value}`);
  }
  return parts.length ? parts.join(' · ') : '四个地区都没有明显变化。';
}

/**
 * 夜间/日结用的一行分配摘要。
 * @param {ReturnType<typeof evaluateAllocation>} result
 */
export function allocationSummary(result) {
  if (!result) return '';
  return result.regions
    .map((region) => `${region.shortLabel}${region.short > 0 ? `缺${region.short}` : '足'}`)
    .join(' · ');
}

/**
 * 从分配结果推一个兼容旧情报回的煤去向标签。
 * 最大的那份煤给谁，旧文本就按谁写；并列按“拆半”。
 * @param {Record<string, SupplyTriple>} draft
 */
export function coalChoiceFromDraft(draft) {
  const scores = SUPPLY_REGIONS.map((region) => ({
    id: region.id,
    amount: draft?.[region.id]?.coal ?? 0,
  })).sort((a, b) => b.amount - a.amount);
  if (!scores[0] || scores[0].amount <= 0) return 'split';
  if (scores[1] && scores[1].amount === scores[0].amount) return 'split';
  const map = { hospital: 'hospital', front: 'garrison', city: 'workers', streets: 'split' };
  return map[scores[0].id] ?? 'split';
}

/**
 * 某地区的当前处境。数字全部来自 state，不写死剧情。
 * @param {{ day?: number, foodDays?: number, coalDays?: number, ammoDays?: number,
 *   stats?: Record<string, number>, factions?: Record<string, number>, threat?: Record<string, number>,
 *   allocations?: Record<number, { result?: ReturnType<typeof evaluateAllocation>, effective?: Record<string, SupplyTriple> }> }} state
 * @param {string} regionId
 */
export function regionBrief(state, regionId) {
  const region = REGION_BY_ID[regionId] ?? SUPPLY_REGIONS[0];
  const issue = dailyIssue(state);
  const need = region.needs;
  const stats = state.stats ?? {};
  const factions = state.factions ?? {};
  const prevRecord = state.allocations?.[(state.day ?? 1) - 1];
  const prev = prevRecord?.effective?.[region.id] ?? prevRecord?.result?.effective?.[region.id] ?? null;
  const prevLine = prev
    ? `昨天拿到粮 ${prev.food}、煤 ${prev.coal}、弹 ${prev.ammo}。`
    : '昨天没有分配记录。今天由你签字。';

  if (region.id === 'hospital') {
    const beds = 120 + Math.round((100 - (stats.trust ?? 50)) * 0.6);
    return {
      id: region.id,
      title: '医院',
      kicker: '走廊、手术室、产房',
      image: region.image,
      lines: [
        `走廊里还有 ${beds} 个伤员。今天能发 ${issue.food} 份粮、${issue.coal} 份煤。`,
        `医院至少要 ${need.food} 份粮、${need.coal} 份煤。少一份，炉子就早灭一小时。`,
        `${prevLine}${prev && prev.coal >= need.coal ? '烟囱冒到后半夜。' : prev ? '后半夜，走廊里有人咳到天亮。' : ''}`,
      ],
    };
  }
  if (region.id === 'streets') {
    return {
      id: region.id,
      title: '街道',
      kicker: '配给队、桥下、钟楼',
      image: region.image,
      lines: [
        `配给队从桥下排到钟楼。今天可发 ${issue.food} 份粮。`,
        `街道至少要 ${need.food} 份粮、${need.coal} 份煤。粮少一份，队伍就长一条街。`,
        `信任 ${stats.trust ?? 50} / 秩序 ${stats.order ?? 50}。${(stats.trust ?? 50) < 35 ? '有人在传“城要弃了”。' : '队伍还没散。'}`,
      ],
    };
  }
  if (region.id === 'front') {
    const distance = state.threat?.south;
    return {
      id: region.id,
      title: '前线',
      kicker: '南门、城墙、炮位',
      image: region.image,
      lines: [
        `南门 ${distance ?? '—'} 公里外是敌军。弹药账上还有 ${state.ammoDays ?? 0} 天。`,
        `今天能发 ${issue.ammo} 份弹。前线至少要 ${need.ammo} 份；少一份，秦戍就得把炮表往回收。`,
        `${prevLine}${prev && prev.ammo >= need.ammo ? '夜里炮声没有停。' : prev ? '有人把最后两发压进弹夹。' : '秦戍在等今天的签条。'}`,
      ],
    };
  }
  return {
    id: region.id,
    title: '城邦整体',
    kicker: '水泵、调车场、粮库',
    image: region.image,
    lines: [
      `水泵房、调车场、粮库都靠这张图调度。今天可发 ${issue.coal} 份煤。`,
      `城邦运转至少要 ${need.coal} 份煤、${need.ammo} 份弹。`,
      `物资 ${stats.supply ?? 50} / 首都 ${factions.capital ?? 50}。${(stats.supply ?? 50) < 35 ? '仓库的灯已经不敢全开。' : '至少今晚，水还能抽上来。'}${prev ? ` ${prevLine}` : ''}`,
    ],
  };
}
