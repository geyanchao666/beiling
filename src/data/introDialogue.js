// @ts-check

/**
 * 序幕里战壕两个兵的对话。
 *
 * 这是字幕的唯一文本来源；语音已经去掉，改由 CinematicIntroScene
 * 在逐字显示时按角色发不同音高的“滴滴”声。
 *
 * 两人从头到尾都在同一条战壕里。中间切走的城市、配给、报纸、伤兵、
 * 南门、北线、沙盘只是他们话里提到的东西，不是他们换了地方。
 *
 * mood 目前只留给后续演出/工具使用，不影响字幕。
 *
 * @typedef {{ id:string, shot:string, who:'新兵'|'老兵', mood:string, at:number, text:string }} IntroLine
 * @type {IntroLine[]}
 */
export const INTRO_LINES = [
  { id: 'trench-1', shot: 'trench', who: '新兵', mood: 'bitter', at: 1.0, text: "他妈的，这风往骨头缝里钻。脚趾头都没感觉了。" },
  { id: 'trench-2', shot: 'trench', who: '老兵', mood: 'wry', at: 4.75, text: "让你昨晚把袜子烤干，你非说没事。现在知道厉害了？" },
  { id: 'trench-3', shot: 'trenchClose', who: '新兵', mood: 'angry', at: 1.0, text: "烤个屁。火苗还没烟头大。后勤那帮孙子，说好的棉鞋呢？" },
  { id: 'trench-4', shot: 'trenchClose', who: '老兵', mood: 'sarcastic', at: 4.98, text: "棉鞋？昨儿送上来两车萝卜。说萝卜顶饿。" },
  { id: 'trench-5', shot: 'trenchClose', who: '新兵', mood: 'bitter', at: 8.74, text: "萝卜能当鞋穿？我脚上这双，底都磨透了。" },
  { id: 'trench-6', shot: 'trenchClose', who: '老兵', mood: 'cold', at: 12.25, text: "知足吧。三连昨天分到半袋马料，抢得跟过年似的。" },
  { id: 'city-1', shot: 'city', who: '新兵', mood: 'bitter', at: 1.0, text: "他们自己怎么不啃萝卜。" },
  { id: 'city-2', shot: 'city', who: '老兵', mood: 'wry', at: 3.85, text: "人家在后方，吃罐头。咱们这儿，一斤棒子面换半斤煤。" },
  { id: 'city-3', shot: 'city', who: '老兵', mood: 'cold', at: 7.85, text: "黑市开着呢。只要有钱，死人身上都能刮出二两油。" },
  { id: 'ration-1', shot: 'ration', who: '新兵', mood: 'quiet', at: 1.0, text: "西街口排大队，老百姓买盐。" },
  { id: 'ration-2', shot: 'ration', who: '新兵', mood: 'tense', at: 4.37, text: "他们知道城外头啥样吗？" },
  { id: 'ration-3', shot: 'ration', who: '老兵', mood: 'sarcastic', at: 7.22, text: "知道个屁。报童还喊大捷呢。" },
  { id: 'press-1', shot: 'press', who: '新兵', mood: 'bitter', at: 1.0, text: "报上又说援军到了。" },
  { id: 'press-2', shot: 'press', who: '老兵', mood: 'angry', at: 3.69, text: "到个屁。昨天南门进来的，全是伤兵。担架不够，拿门板抬。" },
  { id: 'press-3', shot: 'press', who: '新兵', mood: 'quiet', at: 7.75, text: "援军呢？" },
  { id: 'press-4', shot: 'press', who: '老兵', mood: 'cold', at: 10.38, text: "援军在报上。" },
  { id: 'hospital-1', shot: 'hospital', who: '老兵', mood: 'bitter', at: 1.0, text: "走廊都是。大夫说没药了，截肢用锯，麻药省着使。" },
  { id: 'hospital-2', shot: 'hospital', who: '新兵', mood: 'quiet', at: 4.84, text: "南门到底丢没丢？" },
  { id: 'hospital-3', shot: 'hospital', who: '老兵', mood: 'cold', at: 7.79, text: "丢了半条街。天亮前又填回去了。" },
  { id: 'street-1', shot: 'street', who: '新兵', mood: 'angry', at: 1.0, text: "我真服了，一天比一天活得寒酸，没补给我们拿什么守。" },
  { id: 'street-2', shot: 'street', who: '新兵', mood: 'tense', at: 4.9, text: "听说了吗？北边铁路让炸了。" },
  { id: 'street-3', shot: 'street', who: '老兵', mood: 'cold', at: 7.92, text: "昨晚炸的，三段。" },
  { id: 'street-4', shot: 'street', who: '老兵', mood: 'sarcastic', at: 10.52, text: "这下好了，补给线都没了，以后可以吃土了。" },
  { id: 'street-5', shot: 'street', who: '新兵', mood: 'quiet', at: 14.36, text: "我哥就在北线。" },
  { id: 'street-6', shot: 'street', who: '老兵', mood: 'quiet', at: 17.24, text: "……抽一口？" },
  { id: 'rail-1', shot: 'rail', who: '新兵', mood: 'tense', at: 1.0, text: "城里人知道吗？" },
  { id: 'rail-2', shot: 'rail', who: '老兵', mood: 'bitter', at: 3.52, text: "知道个屁。报上还写着城防稳固。" },
  { id: 'rail-3', shot: 'rail', who: '老兵', mood: 'cold', at: 6.7, text: "所以上头不让说。说了，谁还守？" },
  { id: 'map-1', shot: 'map', who: '新兵', mood: 'tired', at: 1.0, text: "那咱们守个什么劲？" },
  { id: 'map-2', shot: 'map', who: '老兵', mood: 'quiet', at: 3.94, text: "守到河开。冰化了，船就能进来。" },
  { id: 'map-3', shot: 'map', who: '新兵', mood: 'tense', at: 7.47, text: "东边火车站呢？" },
  { id: 'map-4', shot: 'map', who: '老兵', mood: 'bitter', at: 9.99, text: "昨儿丢了。西边大桥也让人掐了，就剩南边一条缝。" },
  { id: 'map-5', shot: 'map', who: '新兵', mood: 'quiet', at: 13.83, text: "你信船队能进来？" },
  { id: 'map-6', shot: 'map', who: '老兵', mood: 'bitter', at: 16.78, text: "信个屁。可咱不守，后面那帮老百姓咋办。" },
  { id: 'trench-end-1', shot: 'trenchEnd', who: '老兵', mood: 'tense', at: 1.0, text: "少说两句。换岗的来了。" },
  { id: 'trench-end-2', shot: 'trenchEnd', who: '新兵', mood: 'tense', at: 3.85, text: "你听——" },
  { id: 'trench-end-3', shot: 'trenchEnd', who: '老兵', mood: 'urgent', at: 6.13, text: "炮。别抬头。" },
];

/** @deprecated 游戏已改为字幕滴滴声；此配置仅供离线对比工具使用。 */
export const SPEAKER_VOICE = {
  老兵: { voice: 'zh-CN-YunjianNeural', rate: '-10%', pitch: '-4Hz', volume: '+0%' },
  新兵: { voice: 'zh-CN-YunxiNeural', rate: '-2%', pitch: '+2Hz', volume: '+0%' },
};
