// @ts-check

/**
 * 第二幕第 6–8 天的界面文案与后果短句。
 * 数值/flag 只走 GameState 的效果表；这里只放玩家能读到的东西。
 */

/** 第 6 天四条主选择。 */
export const DAY6_OPTIONS = [
  {
    id: 'relief',
    label: '压上预备队，接援军',
    sub: '北隧道能快一点。南门会空。',
  },
  {
    id: 'negotiate',
    label: '私下接敌人的线',
    sub: '问清条件。别让第三个人知道。',
  },
  {
    id: 'han',
    label: '把白旗交给韩廷',
    sub: '首都会知道。价码会变。',
  },
  {
    id: 'both',
    label: '两边都做',
    sub: '援军要煤，敌人要回话。两条线都欠着。',
  },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY6 = {
  relief: [
    { who: '北隧道', text: '工兵和预备队都进了隧道。掘进快了一倍，南门少了一个连。' },
    { text: '秦戍把南门的岗次又加了一班。' },
  ],
  negotiate: [
    { who: '南门', text: '回话递出去了。南面的炮停了一夜，像在等下一句。' },
    { text: '城里没有人知道你去接了线。' },
  ],
  han: [
    { who: '电报房', text: '白旗的抄件发往首都。韩廷的回电只有四个字：知道了，等。' },
    { text: '秦戍在门口站了很久，没有进来。' },
  ],
  both: [
    { who: '值班室', text: '隧道在掘，南门在等回话。两边都以为你只做了他们那一头。' },
    { text: '你桌上的两份电报，日期是同一天。' },
  ],
};

/** 第 6 天信使处置。 */
export const MESSENGER_OPTIONS = [
  {
    id: 'release',
    label: '放他回去',
    sub: '带一句话：条件可以谈。',
  },
  {
    id: 'detain',
    label: '关在门洞',
    sub: '先不杀。也不放。',
  },
  {
    id: 'kill',
    label: '杀了他',
    sub: '南门外会看见。城里不会知道。',
  },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_MESSENGER = {
  release: [
    { who: '南门', text: '信使走出门洞，没有回头。雪地上多了一行往南的脚印。' },
    { text: '他带走了你的话，也带走了你的脸。' },
  ],
  detain: [
    { who: '门洞', text: '信使被关进岗亭后面的小屋。他不吃不喝，只看着墙上的钟。' },
    { text: '南门军士把钥匙交到你手里。' },
  ],
  kill: [
    { who: '南门', text: '枪声很短。雪盖住了门洞外的痕迹。' },
    { text: '第二天，南门外多了一面新的白旗。' },
  ],
};

/** 第 7 天两版校样；fold 是第三条折中版。 */
export const DAY7_HEADLINES = [
  {
    id: 'truth',
    headline: '南门血战',
    sub: '秦戍要这版：让活人知道为什么死',
  },
  {
    id: 'iron',
    headline: '城防如铁',
    sub: '韩廷要这版：首都只认这四个字',
  },
  {
    id: 'fold',
    headline: '血战之后，城防仍在',
    sub: '两边都写一点。两边都不满意',
  },
];

/** 选版前，秦戍与韩廷的电话。 */
export const DAY7_PHONE = [
  { who: '电话', text: '秦戍：名单上八十七个人，报上只有四十三个。剩下的你让他们去哪？' },
  { who: '电话', text: '韩廷：首都看着这份报纸。城防如铁，四个字，够了。' },
  { who: '你', text: '印刷间只剩一次开机。' },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY7 = {
  truth: [
    { who: '印刷间', text: '“南门血战”上了头版。印机停下时，街上已经有人在念名单。' },
    { text: '韩廷的电话响了一夜。' },
  ],
  iron: [
    { who: '印刷间', text: '“城防如铁”印出来了。街上很安静，伤兵家属在报馆门口等名单。' },
    { text: '秦戍没有来电话。' },
  ],
  fold: [
    { who: '印刷间', text: '折中版印出来了。有人说报馆两边都不得罪，也有人说死了的人总算上了报。' },
    { text: '苏敏把两版校样都收进抽屉。' },
  ],
};

/** 第 8 天三条主选择。 */
export const DAY8_OPTIONS = [
  {
    id: 'negotiate',
    label: '正式谈',
    sub: '把条件摆上桌。首都会知道。',
  },
  {
    id: 'refuse',
    label: '公开拒绝',
    sub: '把条件烧掉。城会跟着你。',
  },
  {
    id: 'pressure',
    label: '拿条件逼首都',
    sub: '不签，也不拒。让首都先表态。',
  },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_DAY8 = {
  negotiate: [
    { who: '南门', text: '正式回话送出去了。期限还在走，但桌上第一次有了纸。' },
    { text: '韩廷的电报比回话先到。' },
  ],
  refuse: [
    { who: '城头', text: '条件在城头烧了。纸灰飘下去，守军没有欢呼，只是把枪端平。' },
    { text: '首都的电报只有一行：你可知道后果。' },
  ],
  pressure: [
    { who: '电报房', text: '条件抄件发往首都，附一句：七十二小时。首都第一次没有立刻回电。' },
    { text: '南境的炮停了半天，又在东侧响起来。' },
  ],
};

/** 第 8 天“告诉谁”。 */
export const TELL_OPTIONS = [
  {
    id: 'qin',
    label: '只告诉秦戍',
    sub: '守军会稳住。首都会怀疑。',
  },
  {
    id: 'han',
    label: '只告诉韩廷',
    sub: '首都会替你挡。秦戍会寒心。',
  },
  {
    id: 'su',
    label: '只告诉苏敏',
    sub: '报馆会知道。城里迟早知道。',
  },
  {
    id: 'all',
    label: '都告诉',
    sub: '没有秘密了。',
  },
  {
    id: 'none',
    label: '谁也不告诉',
    sub: '一个人扛。夜里会更长。',
  },
];

/** @type {Record<string, { who?: string, text: string }[]>} */
export const AFTER_TELL = {
  qin: [
    { who: '指挥部', text: '秦戍看完条件，把它折好，压在地图下面。' },
    { text: '他说：南门还在。' },
  ],
  han: [
    { who: '电报房', text: '韩廷的回电来得很快：条件先压住，首都来处理。' },
    { text: '他没有问城里的人怎么想。' },
  ],
  su: [
    { who: '报馆', text: '苏敏看完条件，只问了一句：你希望我印吗？' },
    { text: '她没有等你回答，就把副本锁进抽屉。' },
  ],
  all: [
    { who: '值班室', text: '秦戍、韩廷、苏敏都知道了。三个人第一次坐在同一张桌前。' },
    { text: '没有人先开口。' },
  ],
  none: [
    { who: '办公室', text: '条件重新锁回保险箱。城里没有任何人知道。' },
    { text: '期限在墙上走。' },
  ],
};

/** 第 6 天主选择后的夜间短句（接在情报夹夜间文本后）。 */
/** @type {Record<string, string[]>} */
export const NIGHT_DAY6 = {
  relief: ['隧道里的灯亮了一夜。南门少了一个连，岗次更密。'],
  negotiate: ['南门没有炮声。你把回话的底稿烧了。'],
  han: ['首都的电报压在抽屉里。秦戍没有来问。'],
  both: ['两条线都亮着灯。你不知道哪一条会先断。'],
};

/** @type {Record<string, string[]>} */
export const NIGHT_DAY7 = {
  truth: ['街上有人在路灯下念阵亡名单。'],
  iron: ['报馆门口的名单，到半夜还没人收。'],
  fold: ['两版校样都留了一张。苏敏说，留着以后看。'],
};

/** @type {Record<string, string[]>} */
export const NIGHT_DAY8 = {
  negotiate: ['期限还剩六十小时。桌上的纸没有收。'],
  refuse: ['城头的纸灰被风吹散。南门没有新的白旗。'],
  pressure: ['首都的回电还没来。电报房的灯一直亮着。'],
};

export const DEADLINE_LINES = [
  { who: '墙上的钟', text: '期限还剩七十二小时。' },
  { text: '钟走得很准。' },
];
