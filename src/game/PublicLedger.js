// @ts-check

/**
 * “公布 / 隐瞒”账本：只读派生，不参与路线与结局判定。
 *
 * 核心命题不是“说真话一定更好”，而是每一次公布都要有人付账，
 * 每一次隐瞒也都要有人付账。这个账本只把已经发生的选择翻译成
 * 玩家能看见的代价，不改 GameState 的数值。
 */

const MODE_LABEL = {
  publish: '公布',
  conceal: '隐瞒',
  mixed: '折中',
};

/**
 * day -> choices 字段 -> 选项 id -> { mode, cost }
 * @type {Record<number, Record<string, Record<string, { mode: 'publish'|'conceal'|'mixed', cost: string }>>>}
 */
const LEDGER = {
  1: {
    opening: {
      hope: { mode: 'conceal', cost: '第一批相信“援军在路上”的人，往南门去了。' },
      partial: { mode: 'conceal', cost: '“市民勿慌”四个字，让一半人开始收拾行李。' },
      silent: { mode: 'conceal', cost: '街上没人说话，但每个人都在看你的窗。' },
    },
  },
  2: {
    ration: {
      truth: { mode: 'publish', cost: '配给队排到桥下；粮仓的账第一次和街上的碗对得上。' },
      adjust: { mode: 'conceal', cost: '“临时”成了城里最不可信的词。' },
      old: { mode: 'conceal', cost: '旧数字多印了一天，仓库的缺口留到明天。' },
    },
  },
  4: {
    day4: {
      suppress: { mode: 'conceal', cost: '抓走的人里有配给站的；街上安静，但不再看报纸。' },
      'publish-debunk': { mode: 'conceal', cost: '报上说传单是假的；第二天街上的传单更多了。' },
      'publish-original': { mode: 'publish', cost: '“自治”上了头版；首都的电报比雪先到。' },
      'publish-investigate': { mode: 'mixed', cost: '查来源的人没回来；传单在雪里化了，问题还在。' },
    },
  },
  5: {
    press: {
      official: { mode: 'conceal', cost: '头版只有援军；苏敏把来源锁进抽屉。' },
      editorial: { mode: 'mixed', cost: '社论让街上喊起口号；报馆记住了这一天。' },
      leak: { mode: 'publish', cost: '来源上了报；韩廷的电话比印机还响。' },
      seize: { mode: 'conceal', cost: '印刷间贴了封条；城里只剩一种声音。' },
    },
  },
  6: {
    day6: {
      negotiate: { mode: 'conceal', cost: '谈判在密室里开始；街上不知道，南门也不知道。' },
      han: { mode: 'conceal', cost: '条件交到韩廷手里；首都知道了，南门不知道。' },
      both: { mode: 'mixed', cost: '两边都应下；两份承诺都不能见光。' },
    },
  },
  7: {
    day7: {
      truth: { mode: 'publish', cost: '真相上了头版；南门的人开始问援军到底在哪。' },
      iron: { mode: 'conceal', cost: '“城防如铁”印了十万份；真相少了一截。' },
      fold: { mode: 'mixed', cost: '两版折中；谁都能接受，谁都不满意。' },
    },
  },
  8: {
    day8Main: {
      negotiate: { mode: 'conceal', cost: '正式谈判桌摆开；首都的电报停了。' },
      refuse: { mode: 'publish', cost: '公开拒绝传遍全城；守军挺直了腰，谈判的门关上了。' },
      pressure: { mode: 'conceal', cost: '拿条件逼首都；援军动了，首都知道是谁递的刀。' },
    },
  },
  9: {
    day9: {
      public: { mode: 'publish', cost: '全城看见三十天；报馆门口排队，首都记下你的名字。' },
      deny: { mode: 'conceal', cost: '印版砸了；街上安静，苏敏没有再打电话。' },
      sacrifice: { mode: 'conceal', cost: '苏敏被带走；头版照旧，城里知道她替谁担了。' },
    },
  },
  11: {
    day11: {
      truth: { mode: 'publish', cost: '全部档案上排版台；这一次不再需要谁批准。' },
      autonomy: { mode: 'conceal', cost: '停火线画在地图上；街上还以为是守城。' },
    },
  },
  12: {
    day12: {
      broadcast: { mode: 'publish', cost: '声音送出城；首都也听见了。' },
      press: { mode: 'publish', cost: '号外印在传单背面；纸薄，字透过来。' },
      archive: { mode: 'conceal', cost: '档案封存；真相留给后来的人。' },
    },
  },
  13: {
    day13: {
      archive: { mode: 'conceal', cost: '档案写完，锁进抽屉；你没有说出去。' },
      burn: { mode: 'conceal', cost: '证据烧了；火光照亮办公室，也照亮你的手。' },
      call: { mode: 'mixed', cost: '只打了一个电话；有些话没有第三个人听见。' },
      broadcast: { mode: 'publish', cost: '最后一夜，你把三十天念了出去。' },
      nothing: { mode: 'conceal', cost: '最后一夜什么也没做；雪替你把声音盖住。' },
    },
  },
  14: {
    day14: {
      truth: { mode: 'publish', cost: '最后一份头版印出真相；全城都看见了。' },
      iron: { mode: 'mixed', cost: '头版写“北岭仍在”；真相留在桌下。' },
      blank: { mode: 'conceal', cost: '头版是白纸；三十天没有留下一个字。' },
    },
  },
};

/**
 * 从当前状态派生账本。只读，不写 state。
 * @param {import('./GameState.js').GameState} state
 */
export function publicLedger(state) {
  const entries = [];
  for (const [dayText, fields] of Object.entries(LEDGER)) {
    const day = Number(dayText);
    for (const [field, options] of Object.entries(fields)) {
      const id = state.choices?.[field];
      if (!id) continue;
      const item = options[id];
      if (!item) continue;
      entries.push({ day, field, id, ...item });
    }
  }
  entries.sort((a, b) => a.day - b.day);
  const counts = { publish: 0, conceal: 0, mixed: 0 };
  for (const entry of entries) counts[entry.mode] += 1;
  return {
    entries,
    counts,
    last: entries[entries.length - 1] ?? null,
  };
}

/**
 * 夜间一句账。当天有信息类选择就报当天的代价，否则报累计。
 * @param {import('./GameState.js').GameState} state
 */
export function ledgerNightLine(state) {
  const ledger = publicLedger(state);
  const today = [...ledger.entries].reverse().find((entry) => entry.day === state.day);
  if (today) return `今天的账：${MODE_LABEL[today.mode]}。${today.cost}`;
  return `这本账：公布 ${ledger.counts.publish} · 隐瞒 ${ledger.counts.conceal} · 折中 ${ledger.counts.mixed}。`;
}

/**
 * 结局页一行：公布/隐瞒/折中次数。
 * @param {import('./GameState.js').GameState} state
 */
export function ledgerSummary(state) {
  const { counts } = publicLedger(state);
  return `公布 ${counts.publish} 次 · 隐瞒 ${counts.conceal} 次 · 折中 ${counts.mixed} 次`;
}

export { MODE_LABEL };
