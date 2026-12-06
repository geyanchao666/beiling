// @ts-check

/**
 * 第 6–8 天的关键事件。只放玩家读到的台词、选项和后续钩子；
 * 数值/flag 统一走 GameState 的 KEY_EFFECTS，不写在这里。
 *
 * 密室不是“主角当面谈”：机要秘书替主角去，回来后逐句复述。
 * 玩家在出发前给一句原话，在每一拍决定秘书只能怎么接。
 */

/** 第 6 天 · 南边 03 的密室。 */
export const DAY6_SPY_MEETING = {
  id: 'spy6',
  title: '南城 · 密室',
  subtitle: '第 6 天 · 09:40 · 机要秘书复述',
  imageKey: 'day6-negotiate',
  closing: '笔录到此。灯还亮着。',
  beats: [
    {
      id: 'brief',
      speaker: '机要秘书',
      lines: [
        { who: '机要秘书', text: '粮行后门。对方只来一个人，便衣，没带枪。' },
        { who: '机要秘书', text: '他先问：北岭还能守几天。' },
      ],
      prompt: '出发前，你只给他一句原话。',
      options: [
        {
          id: 'listen-only',
          label: '只带耳朵去',
          sub: '不承诺，不落字，不问价。',
          reaction: { who: '机要秘书', text: '他进门后只说了一句：我是来听条件的。' },
        },
        {
          id: 'buy-time',
          label: '可以买时间，不卖城',
          sub: '停火能谈；开城不谈。',
          reaction: { who: '机要秘书', text: '他说：北岭可以买时间，不卖城。' },
        },
        {
          id: 'probe-wei',
          label: '先把魏克摆上桌',
          sub: '问问东侧那两门炮是谁挪的。',
          reaction: { who: '机要秘书', text: '他先问：东侧那两门炮，是谁挪的？' },
        },
      ],
    },
    {
      id: 'room1',
      speaker: '南境来人',
      lines: [
        { who: '南境来人', text: '粮行的灯很暗。他把手放在桌上，没有摘手套。' },
        { who: '南境来人', text: '他说：陆将军要的不是城，是少死几个人。' },
      ],
      prompt: '秘书按你的话，只能再问一句。',
      options: [
        {
          id: 'ask-terms',
          label: '问他：条件写在哪',
          sub: '先看纸，再听价。',
          reaction: { who: '南境来人', text: '他笑了一下：纸可以看，不能抄。' },
        },
        {
          id: 'ask-wei',
          label: '问他：魏克知不知道',
          sub: '把东侧的炮摆上桌。',
          reaction: { who: '南境来人', text: '听到魏克的名字，他的手停了一下。' },
        },
        {
          id: 'refuse-city',
          label: '告诉他：北岭不卖城',
          sub: '只买时间。',
          reaction: { who: '南境来人', text: '他说：不卖城，那就只能买时间。' },
        },
      ],
    },
    {
      id: 'room2',
      speaker: '南境来人',
      lines: [
        { who: '南境来人', text: '他推来一张没有抬头的纸：自治，缴械，交出秦、韩。' },
        { who: '南境来人', text: '期限三天。他说，纸不能带走。' },
      ],
      prompt: '这张纸，怎么带回去？',
      options: [
        {
          id: 'memorize',
          label: '记在脑子里',
          sub: '不留纸。回去凭记忆写。',
          reaction: { who: '机要秘书', text: '纸上没有抬头。他一路背回来，进门先要了纸笔。' },
        },
        {
          id: 'wax-seal',
          label: '要一份带蜡封的',
          sub: '有纸才有证据；也会留下把柄。',
          reaction: { who: '机要秘书', text: '蜡封还在。他把纸放在桌上，没先拆。' },
        },
        {
          id: 'verbal-only',
          label: '只带一句口信',
          sub: '不记条款，只带他的原话。',
          reaction: { who: '机要秘书', text: '他没带纸。只带回一句：三天，从今晚算。' },
        },
      ],
    },
    {
      id: 'debrief',
      speaker: '机要秘书',
      lines: [
        { who: '机要秘书', text: '回来时，他先把大衣挂在门口。' },
        { who: '机要秘书', text: '他说：条件是真的。魏克的人已经在查电报房。' },
      ],
      prompt: '复述到此。下一步？',
      options: [
        {
          id: 'keep-secret',
          label: '先压住，只你知道',
          sub: '不让第三个人碰这张纸。',
        },
        {
          id: 'tell-han',
          label: '让韩廷知道',
          sub: '首都会替你挡，也会记你一笔。',
        },
        {
          id: 'tell-qin',
          label: '让秦戍知道',
          sub: '南门会稳，首都那边更难交代。',
        },
      ],
    },
  ],
};

/** 第 6 天 · 韩廷当面冷逼。 */
export const DAY6_HAN_PRESSURE = {
  id: 'han6',
  title: '城防委员会 · 会客室',
  subtitle: '第 6 天 · 08:10 · 韩廷到访',
  imageKey: 'day6-han',
  closing: '韩廷拿起帽子。门没有关严。',
  beats: [
    {
      id: 'pressure',
      speaker: '韩廷',
      lines: [
        { who: '韩廷', text: '韩廷没坐。他把帽子放在桌角，先看了一眼墙上的钟。' },
        { who: '韩廷', text: '首都要的不是解释。是一句话：北岭不降。' },
      ],
      prompt: '你怎么回？',
      options: [
        {
          id: 'pledge',
          label: '明确回：不降',
          sub: '首都满意。南境会听见。',
          reaction: { who: '韩廷', text: '韩廷点头：这句话，我会原样发回首都。' },
        },
        {
          id: 'hedge',
          label: '只说：城还在',
          sub: '不落把柄。韩廷会追问。',
          reaction: { who: '韩廷', text: '韩廷看着你：城还在，不等于城不降。' },
        },
        {
          id: 'ask-relief',
          label: '反问：援军在哪',
          sub: '把首都的承诺摆上桌。',
          reaction: { who: '韩廷', text: '韩廷没有回答。他把钟又看了一眼。' },
        },
      ],
    },
    {
      id: 'copy',
      speaker: '韩廷',
      lines: [
        { who: '韩廷', text: '他把白旗抄件的封皮推过来。' },
        { who: '韩廷', text: '这个，我要带走。还有，别让南边以为你还有第二条线。' },
      ],
      prompt: '抄件给不给？',
      options: [
        {
          id: 'hand-copy',
          label: '交给他',
          sub: '首都替你挡一半。南境会知道你交了什么。',
        },
        {
          id: 'withhold',
          label: '只给信使，不给抄件',
          sub: '留一手。韩廷会记着。',
        },
        {
          id: 'challenge',
          label: '反问他：首都怕什么',
          sub: '把压力推回去。',
        },
      ],
    },
    {
      id: 'cipher',
      speaker: '机要秘书',
      lines: [
        { who: '机要秘书', text: '韩廷走后，他把南边 03 的密电放在灯上。' },
        { who: '机要秘书', text: '南边还在等回话。烧掉，就等于拒绝。' },
      ],
      prompt: '这封密电，怎么处理？',
      options: [
        {
          id: 'burn',
          label: '烧掉',
          sub: '南边 03 会知道被拒绝。',
          reaction: { who: '机要秘书', text: '纸卷起来，字先黑，再白。南边 03 没有再呼。' },
        },
        {
          id: 'file',
          label: '存档',
          sub: '留证据。首都迟早会查。',
          reaction: { who: '机要秘书', text: '密电进了档案柜。钥匙在你手里。' },
        },
        {
          id: 'cold-refuse',
          label: '回一句：不谈',
          sub: '让南边死心。南门会听见炮声。',
          reaction: { who: '机要秘书', text: '回话只有四个字：北岭不谈。' },
        },
      ],
    },
  ],
};

/** 第 6 天 · 援军：南门与隧道的最后一批煤。 */
export const DAY6_GATE_SUPPLY = {
  id: 'gate6',
  title: '南门 · 煤堆',
  subtitle: '第 6 天 · 10:20 · 秦戍',
  imageKey: 'day6-relief',
  closing: '秦戍把煤单折好，放进内袋。',
  beats: [
    {
      id: 'coal',
      speaker: '秦戍',
      lines: [
        { who: '秦戍', text: '预备队进了隧道。南门少一个连，岗次补不上。' },
        { who: '秦戍', text: '煤只够一夜。你给一句话，我给南门一个交代。' },
      ],
      prompt: '最后一批煤，给谁？',
      options: [
        {
          id: 'south',
          label: '给南门',
          sub: '守军能撑住。隧道会慢。',
          reaction: { who: '秦戍', text: '秦戍把煤单折起来：南门记这一笔。' },
        },
        {
          id: 'tunnel',
          label: '给隧道',
          sub: '援军能快一点。南门会冷。',
          reaction: { who: '秦戍', text: '秦戍没说话。他把南门的岗次又划掉一班。' },
        },
        {
          id: 'split',
          label: '两边各半',
          sub: '谁都暖不了。至少都亮着。',
          reaction: { who: '秦戍', text: '秦戍看了一眼煤堆：半车，够亮，不够暖。' },
        },
      ],
    },
    {
      id: 'word',
      speaker: '秦戍',
      lines: [
        { who: '秦戍', text: '他把南门布防图折起来，问你：白旗那边，回不回话？' },
        { who: '秦戍', text: '你说一句，我照办。' },
      ],
      prompt: '回不回？',
      options: [
        {
          id: 'send',
          label: '递一句：可以谈',
          sub: '留一条线。首都知道了会问。',
        },
        {
          id: 'no',
          label: '不回，等援军',
          sub: '南门会稳。南境会当作拒绝。',
        },
        {
          id: 'han',
          label: '让韩廷来决定',
          sub: '把责任推回首都。',
        },
      ],
    },
  ],
};

/** 第 6 天 · 两边都做：密电和煤单同一天到桌上。 */
export const DAY6_BOTH_SUPPLY = {
  id: 'both6',
  title: '值班室 · 两条线',
  subtitle: '第 6 天 · 09:10 · 两边都在等',
  imageKey: 'day6-both',
  closing: '两盏灯都亮着。哪一盏都不能先灭。',
  beats: [
    {
      id: 'priority',
      speaker: '机要秘书',
      lines: [
        { who: '机要秘书', text: '密电和南门的煤单，同一天放在你桌上。' },
        { who: '秦戍', text: '隧道要煤。南边要回话。两边都以为你只做他们那一头。' },
      ],
      prompt: '今天先顾哪一头？',
      options: [
        {
          id: 'south',
          label: '先顾南门',
          sub: '煤给守军。密电晚一天回。',
          reaction: { who: '秦戍', text: '秦戍接过煤单：南门不会先垮。' },
        },
        {
          id: 'tunnel',
          label: '先顾隧道',
          sub: '煤给援军。南边继续等。',
          reaction: { who: '机要秘书', text: '秘书把密电压回抽屉：南边会当作沉默。' },
        },
        {
          id: 'split',
          label: '两头都压一点',
          sub: '煤拆半，回话只给一句。',
          reaction: { who: '秦戍', text: '秦戍看着半车煤：够点灯，不够守夜。' },
        },
      ],
    },
    {
      id: 'wei',
      speaker: '机要秘书',
      lines: [
        { who: '机要秘书', text: '秘书问：回话里，要不要提魏克？' },
        { who: '机要秘书', text: '他说，南境来人最怕这个名字。' },
      ],
      prompt: '提不提？',
      options: [
        {
          id: 'mention',
          label: '提。让他知道我们在看',
          sub: '南境会收敛。也会查内线。',
        },
        {
          id: 'hide',
          label: '不提。只谈停火',
          sub: '少一个把柄。',
        },
        {
          id: 'qin',
          label: '让秦戍决定',
          sub: '守军会记住。首都也会知道。',
        },
      ],
    },
  ],
};

/** 第 7 天 · 如果第 6 天拿到了条件，苏敏会先看到副本。 */
export const DAY7_SU_ECHO = {
  id: 'spy7',
  title: '报馆 · 苏敏的抽屉',
  subtitle: '第 7 天 · 05:30 · 条件副本',
  imageKey: 'two-headlines',
  closing: '苏敏把抽屉锁上。钥匙留在桌上。',
  beats: [
    {
      id: 'copy',
      speaker: '苏敏',
      lines: [
        { who: '苏敏', text: '她把一张没有抬头的纸放在桌上。' },
        { who: '苏敏', text: '这是条件副本。你希望我印，还是锁起来？' },
      ],
      prompt: '这份副本，怎么处理？',
      options: [
        {
          id: 'keep-copy',
          label: '留着，先不印',
          sub: '报馆会记住。首都也会查。',
        },
        {
          id: 'burn-copy',
          label: '烧掉',
          sub: '不留证据。条件还在保险箱。',
        },
        {
          id: 'give-han',
          label: '交给韩廷',
          sub: '首都替你压住。苏敏会寒心。',
        },
      ],
    },
  ],
};

/** 第 8 天 · 首都专线：不降 + 粮煤。 */
export const DAY8_COURT = {
  id: 'court8',
  title: '办公室 · 首都专线',
  subtitle: '第 8 天 · 06:10 · 韩廷',
  imageKey: 'day8-pressure',
  closing: '电话挂断。听筒还是热的。',
  beats: [
    {
      id: 'oath',
      speaker: '韩廷',
      lines: [
        { who: '韩廷', text: '韩廷在电话那头。他没有问条件，只问了一句：' },
        { who: '韩廷', text: '首都要一句话。北岭不降。你说。' },
      ],
      prompt: '你怎么回？',
      options: [
        {
          id: 'pledge',
          label: '明确回：不降',
          sub: '首都满意。南境会听见。',
          reaction: { who: '韩廷', text: '韩廷说：好。这句话，我记下了。' },
        },
        {
          id: 'hedge',
          label: '只说：城还在',
          sub: '不落把柄。韩廷会追问。',
          reaction: { who: '韩廷', text: '韩廷停了两秒：城还在，不等于城不降。' },
        },
        {
          id: 'pushback',
          label: '反问：援军在哪',
          sub: '把首都的承诺摆上桌。',
          reaction: { who: '韩廷', text: '韩廷说：援军在等你的态度。' },
        },
      ],
    },
    {
      id: 'supply',
      speaker: '韩廷',
      lines: [
        { who: '韩廷', text: '首都要两车粮、一车煤。后天之前。' },
        { who: '韩廷', text: '给，首都替你压南境。不给，援军协调自己想办法。' },
      ],
      prompt: '粮和煤，给不给？',
      options: [
        {
          id: 'give',
          label: '给',
          sub: '粮煤立刻少一截。首都暂缓。',
        },
        {
          id: 'delay',
          label: '拖',
          sub: '先说过两天。首都记一笔。',
        },
        {
          id: 'refuse',
          label: '拒',
          sub: '守军会挺你。首都卡援军。',
        },
      ],
    },
  ],
};

/** 第 9–14 天只留钩子；做后续日时直接读这些 flag。不参与结局判定。 */
export const KEY_HOOKS = {
  9: [
    { requires: ['courtSupplied'], note: '首都来催第二车粮；南门知道粮车出了城。' },
    { requires: ['courtDelayed'], note: '首都的电报到了，措辞变冷。' },
    { requires: ['courtRefused'], note: '援军协调停摆；秦戍提出自己去找煤。' },
    { requires: ['spyPaper'], note: '蜡封副本还在抽屉；魏克的人开始查纸源。' },
    { requires: ['spyWeiSuspicious'], note: '电报房外多了陌生人。' },
  ],
  10: [
    { requires: ['suHasCopy'], note: '苏敏准备把副本印成号外。' },
    { requires: ['hanHasCopy'], note: '韩廷用抄件向首都换援军日期。' },
    { requires: ['spyBoughtTime'], note: '南境停火到期，陆敬堂要下一句。' },
  ],
  11: [
    { requires: ['gateBackchannel'], note: '南门有人私下过线，被秦戍抓住。' },
    { requires: ['tunnelCoal'], note: '隧道进度领先，援军先遣队提前到。' },
  ],
  12: [
    { requires: ['courtPledge'], note: '首都把“北岭不降”印成传单空投。' },
    { requires: ['spyKept'], note: '只有你和秘书知道全部条件；秘书开始失眠。' },
  ],
  13: [
    { requires: ['courtSupplied'], note: '首都粮车在城外被截，首都怀疑你通敌。' },
    { requires: ['courtRefused'], note: '守军粮尽，秦戍要求公开条件。' },
  ],
  14: [
    { requires: ['publicRefusal'], note: '城头烧条件的影像传遍南境。' },
    { requires: ['talksOpen'], note: '南境在最后一天等一个签字。' },
  ],
};

/** 第 8 天日结卡上的下一日钩子，只显示，不参与判定。 */
export const NEXT_DAY_TEASERS = {
  courtSupplied: '第 9 天：首都来催第二车粮。',
  courtDelayed: '第 9 天：首都的电报到了。',
  courtRefused: '第 9 天：援军协调停了。',
  spyPaper: '第 9 天：蜡封副本还在你抽屉里。',
  spyWeiSuspicious: '第 9 天：魏克的人在查电报房。',
  default: '第 9 天：期限还剩四十八小时。',
};
