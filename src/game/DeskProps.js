// @ts-check

/**
 * 桌面道具表。
 *
 * 道具不是菜单：每件有固定桌面位置、解锁日、是否当日必需。
 * 第 1 天仍在开场案头；第 2 天起进入桌面。
 * 第 3 天加配给账和沙盘，六件齐。
 */

/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   hint: string,
 *   unlockDay: number,
 *   required: boolean,
 *   box: { x: number, y: number, w: number, h: number },
 * }} DeskProp
 */

/** @type {DeskProp[]} */
export const DESK_PROPS = [
  {
    id: 'phone',
    label: '电话',
    hint: '电话',
    unlockDay: 2,
    required: false,
    box: { x: 330, y: 158, w: 110, h: 74 },
  },
  {
    id: 'news',
    label: '晨报',
    hint: '当天的报纸',
    unlockDay: 2,
    required: true,
    box: { x: 24, y: 150, w: 130, h: 84 },
  },
  {
    id: 'map',
    label: '城图',
    hint: '分配今天的粮、煤、弹',
    unlockDay: 2,
    required: true,
    box: { x: 166, y: 142, w: 148, h: 92 },
  },
  {
    id: 'intel',
    label: '情报夹',
    hint: '敌军、密电、民心',
    unlockDay: 2,
    required: true,
    box: { x: 156, y: 26, w: 150, h: 92 },
  },
  {
    id: 'ledger',
    label: '配给账',
    hint: '库存和昨天的分配',
    unlockDay: 3,
    required: false,
    box: { x: 24, y: 34, w: 120, h: 78 },
  },
  {
    id: 'sand',
    label: '沙盘',
    hint: '南门、城墙、预备队',
    unlockDay: 3,
    required: false,
    box: { x: 320, y: 32, w: 136, h: 86 },
  },
];

export const DESK_PROP_BY_ID = Object.freeze(
  Object.fromEntries(DESK_PROPS.map((prop) => [prop.id, prop])),
);

/** @param {number} day */
export function deskPropsFor(day) {
  return DESK_PROPS.filter((prop) => prop.unlockDay <= day);
}

/** @param {number} day */
export function requiredDeskPropsFor(day) {
  return deskPropsFor(day).filter((prop) => prop.required);
}

/** @param {string} id */
export function deskPropById(id) {
  return DESK_PROP_BY_ID[id] ?? null;
}
