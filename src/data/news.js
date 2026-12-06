// @ts-check

/**
 * 每天晨报的固定两块：世界新闻 + 一封来信。头版来自玩家最近一次头版选择。
 * 第 1 天在开场校样夹里定头版；第 2、3 天只读。
 * @type {Record<number, { world: { label: string, text: string }[], letter: { label: string, text: string } }>}
 */
export const NEWS_BY_DAY = {
  2: {
    world: [
      { label: '南门', text: '难民还在进城' },
      { label: '北线', text: '铁路未通' },
    ],
    letter: { label: '来信', text: '配给站的队伍从街口排到桥下。' },
  },
  3: {
    world: [
      { label: '南门', text: '昨夜交火' },
      { label: '北线', text: '援军仍无日期' },
    ],
    letter: { label: '来信', text: '炮声一夜没停。城墙还在。' },
  },
  4: {
    world: [
      { label: '配给站', text: '抢粮' },
      { label: '南境', text: '传单写自治' },
    ],
    letter: { label: '来信', text: '自治是什么？' },
  },
  5: {
    world: [
      { label: '医院', text: '煤只够三天' },
      { label: '调车场', text: '工人停工待煤' },
    ],
    letter: { label: '来信', text: '伤兵名单又长了一页。' },
  },
  6: {
    world: [
      { label: '北线', text: '隧道有微弱呼号' },
      { label: '南门', text: '白旗后停炮一夜' },
    ],
    letter: { label: '南门', text: '白布挂在枪通条上。' },
  },
  7: {
    world: [
      { label: '印刷间', text: '纸只够印一版' },
      { label: '南门', text: '伤亡八十七人' },
    ],
    letter: { label: '报馆', text: '两版校样并排。' },
  },
  8: {
    world: [
      { label: '南境', text: '正式条件送到' },
      { label: '城墙', text: '期限七十二小时' },
    ],
    letter: { label: '苏敏', text: '条件副本在我手里。' },
  },
  9: {
    world: [
      { label: '报馆', text: '旧报被查' },
      { label: '南门', text: '炮声停了半天' },
    ],
    letter: { label: '排字工', text: '还有一块印版，没登记。' },
  },
  10: {
    world: [
      { label: '医院', text: '止痛药没了' },
      { label: '火线', text: '担架队等停火' },
    ],
    letter: { label: '院长', text: '地窖的门，开不开？' },
  },
  11: {
    world: [
      { label: '委员会', text: '四条路摆上桌' },
      { label: '北门', text: '车队开始编号' },
    ],
    letter: { label: '秦戍', text: '南门还有三百七十四人。' },
  },
  12: {
    world: [
      { label: '北线', text: '隧道最后一段' },
      { label: '南门', text: '引线埋好了' },
    ],
    letter: { label: '工头', text: '今天能通，也可能塌。' },
  },
  13: {
    world: [
      { label: '街上', text: '有人在门口点灯' },
      { label: '印刷间', text: '最后一份清样' },
    ],
    letter: { label: '苏敏', text: '标题还空着。' },
  },
  14: {
    world: [
      { label: '天亮', text: '解冻前一天' },
      { label: '全城', text: '等最后一份头版' },
    ],
    letter: { label: '报馆', text: '印机还能开一次。' },
  },
};
