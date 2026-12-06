// @ts-check

/**
 * 第三幕第 9–14 天的界面文案、路线与结局。
 * 数值/flag 只在 GameState 的效果表里结算；这里只放玩家读到的东西。
 */

/** 第 9 天：旧报与泄密。 */
export const DAY9_OPTIONS = [
  {
    id: 'public',
    label: '把头版印出来',
    sub: '让全城看见这三十天。报馆会活，首都会记仇。',
  },
  {
    id: 'deny',
    label: '否认，清查印刷间',
    sub: '把纸收回。把知道的人分开。秩序会稳住。',
  },
  {
    id: 'sacrifice',
    label: '让苏敏担下泄密',
    sub: '报馆保不住。她能保住你。',
  },
];

export const DAY9_SUB_OPTIONS = [
  {
    id: 'talks',
    label: '把消息递到南面',
    sub: '让敌人知道城里已经乱了。谈判会快。',
  },
  {
    id: 'qin',
    label: '去找秦戍',
    sub: '先让守军知道，你不会把南门交出去。',
  },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY9 = {
  public: [
    { who: '印刷间', text: '印机重新开了。头版没有社论，只有三十天的日期和名字。' },
    { who: '报馆', text: '苏敏站在门口，看着队伍把报纸一抢而空。她没有笑。' },
    { text: '首都的电报在午后到达：北岭的报纸，什么时候归首都管了？' },
  ],
  deny: [
    { who: '印刷间', text: '印版被抬进院子，当着排字工的面砸了。纸浆流进下水道。' },
    { who: '街上', text: '报馆门口贴出告示：传播不实消息者，按战时条例处置。' },
    { text: '城里安静了。安静得像一张还没印的纸。' },
  ],
  sacrifice: [
    { who: '报馆', text: '苏敏被带走时，把眼镜放在桌上。她没有回头看印机。' },
    { who: '街上', text: '官方通告说，泄密者已经查获。头版照旧。' },
    { text: '你知道她替谁担了。她也知道。' },
  ],
};

export const AFTER_DAY9_SUB = {
  public_talks: [
    { who: '南面', text: '回话来得很快：既然城里已经知道，条件可以再谈。' },
    { text: '你把报纸折好，放进抽屉。' },
  ],
  public_qin: [
    { who: '南门', text: '秦戍看完报纸，只说：南门不会因为一张纸就开。' },
    { text: '他把自己的名字签在守军名册最后一页。' },
  ],
  deny_talks: [
    { who: '南面', text: '南面没有回话。他们大概也在等，等这座城自己乱。' },
    { text: '你把电报压在灯下，直到纸边发黄。' },
  ],
  deny_qin: [
    { who: '南门', text: '秦戍知道纸被收了。他没有问为什么，只把南门的岗加了一班。' },
    { text: '有些事，不问比问更重。' },
  ],
  sacrifice_talks: [
    { who: '南面', text: '南面回话：一个报馆女人的名字，换不来停火。' },
    { text: '谈判桌还在，但椅子少了一把。' },
  ],
  sacrifice_qin: [
    { who: '南门', text: '秦戍问：苏敏呢？你说，她去首都了。' },
    { text: '他看了你很久，最后只敬了个礼。' },
  ],
};

/** 第 10 天：医院。 */
export const DAY10_OPTIONS = [
  {
    id: 'medicine',
    label: '征用全城药品',
    sub: '伤员能活。药铺会关门。',
  },
  {
    id: 'ceasefire',
    label: '向对面提医疗停火',
    sub: '担架能过火线。条件是承认对面也是人。',
  },
  {
    id: 'garrison',
    label: '先保守军',
    sub: '南门不能倒。医院会再冷一夜。',
  },
  {
    id: 'evacuate',
    label: '把医院撤空',
    sub: '人走，楼留给炮。往北要车，要路。',
  },
];

export const DAY10_EVAC_OPTIONS = [
  { id: 'wounded', label: '先运伤员', sub: '走得慢，但名单最清楚。' },
  { id: 'families', label: '先运家属和产妇', sub: '守军会记住谁先走。' },
  { id: 'empty', label: '连器械一起搬空', sub: '医院以后还能开。今天要更多车。' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY10 = {
  medicine: [
    { who: '医院', text: '药铺的门一扇扇关上。药箱抬进地窖时，医生没有说谢。' },
    { who: '南门', text: '秦戍听说药先给了医院，把南门的止痛针减了一半。' },
  ],
  ceasefire: [
    { who: '火线', text: '对面先停了炮。担架队抬着人从两条战壕之间过去。' },
    { text: '这是围城以来，双方第一次为同一件事停火。' },
  ],
  garrison: [
    { who: '医院', text: '医生把最后一支针留给了南门。地窖里的呻吟低了一夜。' },
    { who: '南门', text: '秦戍把针收进怀里，没有用。他说，留给下一个还能开枪的人。' },
  ],
  evacuate: [
    { who: '医院', text: '第一批车在夜里出发。楼里的灯一盏盏灭掉，像在数还剩多少人。' },
    { text: '北门的路面结冰，司机把车灯关了一半。' },
  ],
};

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY10_EVAC = {
  wounded: [
    { who: '车队', text: '伤员先走。每辆车都超重，雪地上留下很深的辙。' },
    { text: '名单上的名字，一个也没有少。' },
  ],
  families: [
    { who: '车队', text: '家属和产妇先走。一个老兵把位置让给了一个抱孩子的女人。' },
    { text: '南门那边，有人整夜没有回头。' },
  ],
  empty: [
    { who: '医院', text: '器械、床架、消毒锅，全搬上了车。最后搬走的是门口那块牌子。' },
    { text: '楼空了。炮打过来时，声音比有人时更响。' },
  ],
};

/** 第 11 天：四条路。 */
export const DAY11_ROUTES = [
  {
    id: 'hold',
    label: '守城',
    sub: '把最后的人压在城墙上，等解冻。',
    note: '看援军、守军、秩序和粮。',
    color: '#b5533c',
  },
  {
    id: 'autonomy',
    label: '自治停火',
    sub: '用正式条件换一纸城下之盟。',
    note: '要正式条件、谈判和敌方主和派。',
    color: '#b08a45',
  },
  {
    id: 'evac',
    label: '撤城',
    sub: '把还能走的人带出去，把城留给雪。',
    note: '要工人、隧道或停火。',
    color: '#5e7f78',
  },
  {
    id: 'truth',
    label: '公开真相',
    sub: '把三十天的账全部印出来。',
    note: '要报馆和真相。',
    color: '#8a6d9b',
  },
];

export const DAY11_PREP_OPTIONS = {
  hold: [
    { id: 'stockpile', label: '封存最后一批粮', sub: '先撑过解冻前三天。街上会知道。' },
    { id: 'fortify', label: '把预备队填进南门', sub: '城墙更硬。城里的最后一张牌摊开。' },
  ],
  autonomy: [
    { id: 'guarantee', label: '要一份公开保证', sub: '白纸黑字。对面会嫌慢。' },
    { id: 'annex', label: '先签秘密附件', sub: '把难看的条款藏起来。' },
  ],
  evac: [
    { id: 'schedule', label: '按车次排表', sub: '工人先走，秩序不散。' },
    { id: 'civilians', label: '妇孺先走', sub: '车会挤。队伍会慢。' },
  ],
  truth: [
    { id: 'print', label: '全文照登', sub: '名字、日期、数字，一个不删。' },
    { id: 'withhold', label: '隐去守军番号', sub: '真相少一块。南门会更安全。' },
  ],
};

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY11 = {
  hold: [
    { who: '南门', text: '守城的命令传下去。没有人欢呼，只有人开始擦枪。' },
    { text: '你在地图上把南门画了一个圈，又把它擦掉。' },
  ],
  autonomy: [
    { who: '南面', text: '正式回话到了：可以谈城下之盟。陆廷芳的名字第一次出现在电报里。' },
    { text: '韩廷的电话在同一刻打来。你没有接。' },
  ],
  evac: [
    { who: '北门', text: '车队开始编号。能走的人先去北线，不能走的留下来等下一班。' },
    { text: '城里第一次有人问：我们还算不算守城？' },
  ],
  truth: [
    { who: '印刷间', text: '全部档案搬上了排版台。苏敏把最后一张底片放进显影盘。' },
    { text: '这一次，头版不再需要谁批准。' },
  ],
};

/** 第 12 天：每条路的最后动作。 */
export const DAY12_OPTIONS = {
  hold: [
    { id: 'mines', label: '在城门下埋雷', sub: '城破时，南门一起炸。' },
    { id: 'guide', label: '派人接援军', sub: '把最后熟悉雪路的人放出去。' },
    { id: 'reserve', label: '打开最后的粮库', sub: '让守军吃一顿饱饭。' },
  ],
  autonomy: [
    { id: 'truce', label: '先停火，再签字', sub: '让双方士兵从战壕里抬头。' },
    { id: 'handover', label: '把城防交给议会', sub: '你退半步。城也许能保住。' },
    { id: 'terms', label: '逼陆廷芳表态', sub: '主和派上台，条件才算数。' },
  ],
  evac: [
    { id: 'rail', label: '抢修北线铁轨', sub: '最后一列车，能装多少人？' },
    { id: 'tunnel', label: '打开北隧道', sub: '走地道。慢，但炮打不到。' },
    { id: 'column', label: '走雪夜车队', sub: '不修路，直接冲北线。' },
  ],
  truth: [
    { id: 'broadcast', label: '占用军用电台', sub: '把声音送出城。首都也会听见。' },
    { id: 'press', label: '印最后一期号外', sub: '纸不够，就印在传单背面。' },
    { id: 'archive', label: '把全部档案封存', sub: '不广播。留给后来的人。' },
  ],
};

/** @type {Record<string, Record<string, { who?: string, text: string }[]>>} */
export const AFTER_DAY12 = {
  hold: {
    mines: [
      { who: '城门', text: '工兵把引线埋进雪里。南门现在是一扇可以关上的门，也是一口棺材。' },
      { text: '秦戍在引线图上签了名。' },
    ],
    guide: [
      { who: '北线', text: '向导队出了城。雪太大，没有人知道他们能不能找到援军。' },
      { text: '南门替他们多打了一轮炮，像在送行。' },
    ],
    reserve: [
      { who: '粮库', text: '最后的粮库开了。守军吃了围城以来第一顿饱饭。' },
      { text: '街上没有分到。没有人闹。' },
    ],
  },
  autonomy: {
    truce: [
      { who: '火线', text: '停火从南门开始，向西延伸。双方士兵从战壕里站起来，没有开枪。' },
      { text: '陆廷芳的名字出现在对面的联络旗上。' },
    ],
    handover: [
      { who: '议会', text: '城防委员会把印章交给议会。你仍是市长，但不再是一个人签字。' },
      { text: '韩廷的电报只有一句：你终于把城交出去了。' },
    ],
    terms: [
      { who: '南面', text: '陆廷芳接过了主和派的话筒。主战派没有鼓掌，也没有开枪。' },
      { text: '条件第一次像一份可以签的文件，而不是一张劝降书。' },
    ],
  },
  evac: {
    rail: [
      { who: '北线', text: '铁轨在夜里接上。第一列车进站时，司机拉了三声汽笛。' },
      { text: '城里的人听见了，开始往北门走。' },
    ],
    tunnel: [
      { who: '隧道', text: '北隧道打开。里面没有灯，只有前面人的背影和后面的脚步声。' },
      { text: '队伍走了整整一夜。' },
    ],
    column: [
      { who: '北门', text: '车队没有等铁轨。车灯全关，沿着雪路一辆接一辆出去。' },
      { text: '南门的炮声替他们盖住了引擎。' },
    ],
  },
  truth: {
    broadcast: [
      { who: '电台', text: '你占用军用电台，念了三十天的日期。声音传到城外，也传到首都。' },
      { text: '念到南门伤亡时，操作员的手停了一下。' },
    ],
    press: [
      { who: '印刷间', text: '号外印在传单背面。纸很薄，字透过来，像两面都写着同一件事。' },
      { text: '苏敏亲自把第一捆抱上街。' },
    ],
    archive: [
      { who: '档案室', text: '全部电报、名单、配给账装进铁箱，封条上写：解冻后启。' },
      { text: '你没有把它送出去。你把它留在了城里。' },
    ],
  },
};

/** 第 13 天：最后一夜。 */
export const DAY13_OPTIONS = [
  { id: 'archive', label: '写下这三十天', sub: '给后来的人留一份能查的账。' },
  { id: 'burn', label: '烧掉最后一批纸', sub: '让该忘的忘掉。让该活的人活。' },
  { id: 'call', label: '给一个人打电话', sub: '今晚只谈私事。' },
  { id: 'broadcast', label: '再开一次电台', sub: '把最后的话送出去。' },
  { id: 'nothing', label: '什么都不做', sub: '坐着，等天亮。' },
];

export const DAY13_CALL_OPTIONS = [
  { id: 'qin', label: '打给秦戍', sub: '问南门还剩多少人。' },
  { id: 'han', label: '打给韩廷', sub: '问首都还记不记得北岭。' },
  { id: 'su', label: '打给苏敏', sub: '问她明天印什么。' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY13 = {
  archive: [
    { who: '桌上', text: '你把日期、名字、每一笔粮和煤写下来。写到南门，笔停了很久。' },
    { text: '天快亮时，档案装进铁箱。钥匙放在灯下。' },
  ],
  burn: [
    { who: '炉子', text: '纸一页页卷起来。火光里，有些名字比另一些亮得久。' },
    { text: '你最后烧的是自己的那份命令。' },
  ],
  call: [
    { who: '电话', text: '总机把线接过去。你听见对面拿起听筒，却没有先开口。' },
    { text: '这一夜，城里只有这一条线是热的。' },
  ],
  broadcast: [
    { who: '电台', text: '你把频率调到全城都能听见的位置。没有稿子，只有你自己的声音。' },
    { text: '说到一半，窗外有人跟着念。' },
  ],
  nothing: [
    { who: '办公室', text: '你坐在桌前，没有开灯。雪落在窗上，像有人在轻轻敲门。' },
    { text: '天快亮了。你什么也没有做。' },
  ],
};

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY13_CALL = {
  qin: [
    { who: '秦戍', text: '“南门还有四百一十七个能拿枪的。”他停了一下，“明天可能少一些。”' },
    { text: '你让他把名单留下。他说，名单一直在。' },
  ],
  han: [
    { who: '韩廷', text: '“首都记得北岭。”他说，“记得的是一座城，不是一个人。”' },
    { text: '电话挂断后，你听见总机那边很久没有拔线。' },
  ],
  su: [
    { who: '苏敏', text: '“明天印什么？”她问。你说，印你看到的。' },
    { text: '她在电话那头笑了一下。那是这三十天里，你第一次听见她笑。' },
  ],
};

/** 第 14 天：最后一份头版。 */
export const DAY14_EDITIONS = [
  {
    id: 'truth',
    label: '印真相',
    sub: '三十天的账，全部上头版。',
  },
  {
    id: 'iron',
    label: '印“北岭仍在”',
    sub: '只留一句话。让城先活过今天。',
  },
  {
    id: 'blank',
    label: '印一张白纸',
    sub: '不写。让每个人自己填。',
  },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY14 = {
  truth: [
    { who: '印刷间', text: '头版没有标题，只有一行日期和三十天的名单。' },
    { text: '印机停下时，天刚好亮。' },
  ],
  iron: [
    { who: '印刷间', text: '头版只有五个字：北岭仍在。' },
    { text: '街上的人把报纸举过头顶，像举一面很小的旗。' },
  ],
  blank: [
    { who: '印刷间', text: '白纸印出来，一张张叠好。没有人问为什么。' },
    { text: '苏敏在第一张上写了一个日期，又把它揉了。' },
  ],
};

/**
 * 结局文本。title 是结局名，kicker 是报纸式眉题，
 * lines 是结局画面逐段文字，epilogue 是最后的落款。
 * @type {Record<string, {
 *   title: string, kicker: string, tone: string, lines: string[], epilogue: string,
 * }>}
 */
export const ENDINGS = {
  mutiny: {
    title: '哗变',
    kicker: '第 30 天 · 城没有等到解冻',
    tone: 'iron',
    lines: [
      '南门的枪先响。不是朝城外。',
      '守军冲进委员会时，桌上还摊着最后一份配给令。',
      '你没有跑。你把印章放在桌上，等他们进来。',
      '天亮后，城头换了一面旗。旗上什么也没有写。',
    ],
    epilogue: '后来的人只记得：那座城不是被攻破的。',
  },
  truth: {
    title: '头版',
    kicker: '第 30 天 · 全城都看见了',
    tone: 'dawn',
    lines: [
      '头版印出来时，雪停了。',
      '三十天的日期、名字、每一笔粮和煤，全在纸上。',
      '首都在中午来电，要求收回报纸。报馆把电报贴在门口，和报纸一起卖。',
      '南门没有开。但城里第一次有人知道，门为什么一直关着。',
    ],
    epilogue: '解冻那天，北岭还在。报纸被带出了城。',
  },
  autonomy: {
    title: '城下之盟',
    kicker: '第 30 天 · 枪声在南门停下',
    tone: 'amber',
    lines: [
      '陆廷芳在停火线上签了字。主战派的炮没有响。',
      '北岭保留自己的议会、自己的报纸、自己的城门。',
      '首都不承认这份盟约。但它也没有派兵来。',
      '你走出签字的帐篷时，南门的士兵正在把枪背回肩上。',
    ],
    epilogue: '这不是胜利。但这座城第一次不是靠雪活下来的。',
  },
  evac: {
    title: '空城',
    kicker: '第 30 天 · 北线最后一列车',
    tone: 'cold',
    lines: [
      '最后一列车出站时，城里只剩雪和炮。',
      '能走的人都走了。不能走的人，被名字留在了名单上。',
      '南门在身后关上。秦戍没有上车。',
      '你在车窗上看见城墙越来越小，像一个没有写完的句号。',
    ],
    epilogue: '北岭空了很久。后来有人在废墟里找到一叠没有寄出的信。',
  },
  hold: {
    title: '守住',
    kicker: '第 30 天 · 援军从北线进城',
    tone: 'dawn',
    lines: [
      '解冻前一夜，北线的雪里出现了车灯。',
      '援军进城时，南门只剩三百多人还能站着。',
      '秦戍把城门钥匙交给你。钥匙上全是血和雪。',
      '你没有讲话。你只是把钥匙挂回墙上。',
    ],
    epilogue: '北岭守住了。代价写在每一张没有撤下的名单上。',
  },
  east: {
    title: '东缘',
    kicker: '第 30 天 · 一段没有登记的信号',
    tone: 'violet',
    lines: [
      '城破前，东缘电台收到一段没有呼号的信号。',
      '信号只有一句话：往东，雪会停。',
      '你带着还能走的人出了东门。没有人知道那边是什么。',
      '身后，北岭的钟楼响了一声，然后断了。',
    ],
    epilogue: '东边没有地图。但队伍里没有人回头。',
  },
  silence: {
    title: '沉默',
    kicker: '第 30 天 · 没有头版',
    tone: 'iron',
    lines: [
      '第 30 天，报馆没有出报。',
      '城门没有开，也没有被攻破。',
      '雪把所有的声音盖住。配给令、电报、名单，都停在昨天的桌上。',
      '后来的人只知道，北岭有过一段很长的冬天。',
    ],
    epilogue: '没有人知道那三十天里，谁做对了什么。',
  },
};

export const ENDING_ORDER = ['mutiny', 'truth', 'autonomy', 'evac', 'hold', 'east', 'silence'];
