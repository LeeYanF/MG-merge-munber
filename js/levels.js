/**
 * 颜色与数字配置（支持 1~8 阶及更高阶）
 */
export const DOT_COLORS = {
  1: { fill: '#EF3B36', dark: '#C62828', light: '#FF6B66' }, // 红
  2: { fill: '#E39E08', dark: '#B87B00', light: '#FFC13B' }, // 黄/琥珀
  3: { fill: '#2779E6', dark: '#1859B2', light: '#5CA0FF' }, // 蓝
  4: { fill: '#2E9E44', dark: '#1E7530', light: '#57C46D' }, // 绿
  5: { fill: '#8E24AA', dark: '#6A1482', light: '#BA55D3' }, // 紫
  6: { fill: '#8C5A2B', dark: '#633C18', light: '#B37E4B' }, // 棕/铜
  7: { fill: '#0097A7', dark: '#006978', light: '#33C3D1' }, // 青
  8: { fill: '#D81B60', dark: '#A00E43', light: '#F0558E' }, // 玫红
  9: { fill: '#3949AB', dark: '#222F7D', light: '#6675D6' }, // 靛蓝
  10: { fill: '#F4511E', dark: '#BF360C', light: '#FF7D54' }, // 橙红
};

export function getDotStyle(num) {
  if (DOT_COLORS[num]) return DOT_COLORS[num];
  return { fill: '#546E7A', dark: '#37474F', light: '#78909C' };
}

export const GRID_SIZE = 7;

/**
 * 原版 game_config 全局数值
 */
export const ITEM_ODDS = [90, 60, 50, 30, 20, 15, 10, 0]; // 对应等级 1~8
export const ITEM_SCORES = [1, 2, 3, 4, 5, 6, 7, 8];      // 对应等级 1~8
export const FLYING_MERGE_COUNT = 5;                       // 5连及以上生成飞行棋子
export const MAX_ITEM_LEVEL = 8;

export function getItemScore(num, count) {
  const idx = Math.max(0, Math.min(num - 1, ITEM_SCORES.length - 1));
  return count * (ITEM_SCORES[idx] || num);
}

export function getMaxSpawnNum(levelNum, targetNum = 8) {
  let cap = 7;
  if (levelNum <= 2) cap = 3;
  else if (levelNum <= 5) cap = 4;
  else if (levelNum <= 8) cap = 5;
  else if (levelNum <= 10) cap = 6;
  return Math.max(1, Math.min(cap, (targetNum || 8) - 1));
}

function padFieldTo7x7(field) {
  const rows = field.map((r) => r.slice());
  while (rows.length < GRID_SIZE) {
    rows.push(Array(GRID_SIZE).fill(0));
  }
  return rows;
}

/**
 * field 中正数为普通数字，负数为冰冻数字
 */
const ORIGINAL_LEVELS = [
  // 第 1 关（教程关）
  {
    level: 1,
    moves: 30,
    targetNum: 6,
    targetCount: 1,
    iceTarget: 0,
    scoreTarget: 0,
    boostersLocked: true,
    tutorial: {
      from: [4, 0],
      to: [1, 4],
      hint: '点击红色 1，再点击上方空位连成 3 个合并！',
    },
    field: [
      [3, 3, 4, 0, 1, 0, 0],
      [5, 0, 4, 0, 0, 0, 0],
      [5, 2, 0, 0, 1, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 2, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ],
  },
  // 第 2 关
  {
    level: 2,
    moves: 55,
    targetNum: 4,
    targetCount: 3,
    iceTarget: 0,
    scoreTarget: 0,
    boostersLocked: false,
    field: [
      [3, 1, 1, 2, 1, 1, 3],
      [0, 2, 0, 0, 0, 2, 0],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 1, 0, 0, 0],
      [3, 0, 0, 0, 0, 0, 2],
      [3, 1, 0, 0, 0, 1, 2],
      [0, 3, 3, 0, 2, 2, 0],
    ],
  },
  // 第 3 关（破冰 + 合成）
  {
    level: 3,
    moves: 35,
    targetNum: 5,
    targetCount: 1,
    iceTarget: 10,
    scoreTarget: 0,
    boostersLocked: false,
    field: [
      [-2, -1, 0, 0, 0, -1, 2],
      [-1, 0, 0, 0, 0, 0, -1],
      [0, 0, 0, 1, 0, 0, 0],
      [1, 0, 0, 1, 0, 0, 1],
      [-1, 0, 0, 0, 0, 0, -1],
      [2, -1, 0, 0, 0, -1, -2],
    ],
  },
  // 第 4 关
  {
    level: 4,
    moves: 30,
    targetNum: 6,
    targetCount: 3,
    iceTarget: 0,
    scoreTarget: 0,
    boostersLocked: false,
    field: [
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 2, 1, 2, 0, 0],
      [0, 0, 1, 3, 1, 0, 0],
      [0, 0, 1, 3, 1, 0, 0],
      [0, 0, 2, 1, 2, 0, 0],
      [0, 0, 0, 0, 0, 0, 0],
    ],
  },
  // 第 5 关
  {
    level: 5,
    moves: 45,
    targetNum: 4,
    targetCount: 1,
    iceTarget: 0,
    scoreTarget: 0,
    boostersLocked: false,
    field: [
      [2, 0, 2, 1, 2, 0, 2],
      [0, 2, 0, 0, 0, 1, 2],
      [2, 0, 0, 7, 6, 0, 0],
      [1, 2, 7, 5, 6, 2, 2],
      [2, 0, 5, 0, 5, 0, 1],
      [1, 1, 0, 0, 0, 1, 2],
      [2, 2, 1, 2, 1, 2, 1],
    ],
  },
  // 第 6 关（破冰 + 分数目标）
  {
    level: 6,
    moves: 25,
    targetNum: 0,
    targetCount: 0,
    iceTarget: 0,
    scoreTarget: 160,
    boostersLocked: false,
    field: [
      [-2, 0, 0, 1, 0, 0, -2],
      [0, 1, -2, -1, -2, 1, 0],
      [0, 0, -2, -3, -2, 0, 0],
      [1, 0, -1, -2, -1, 0, 1],
      [0, 1, 0, 0, 0, 1, 0],
      [-2, 0, 0, 1, 0, 0, -2],
    ],
  },
  // 第 7 关（破冰 + 合成）
  {
    level: 7,
    moves: 40,
    targetNum: 5,
    targetCount: 5,
    iceTarget: 12,
    scoreTarget: 0,
    boostersLocked: false,
    field: [
      [0, 0, 0, 0, 0, -1, -2],
      [0, 0, 1, 0, 1, 0, -1],
      [0, 0, 0, 0, 0, 0, 0],
      [0, 0, 1, 0, 0, 0, -1],
      [-1, 0, 0, 0, 0, -2, -2],
      [-2, -1, 0, 0, -1, -2, -3],
    ],
  },
  // 第 8 关（破冰 + 分数目标）
  {
    level: 8,
    moves: 45,
    targetNum: 0,
    targetCount: 0,
    iceTarget: 0,
    scoreTarget: 300,
    boostersLocked: false,
    field: [
      [2, 0, 0, 1, 0, 0, -1],
      [0, 0, 0, 0, 0, -2, 0],
      [0, 0, 0, 1, -3, 0, 0],
      [0, 0, -3, 1, 0, 0, 0],
      [0, -2, 0, 0, 0, 0, 0],
      [-1, 0, 0, 1, 0, 0, 2],
    ],
  },
  // 第 9 关（纯破冰阶梯挑战）
  {
    level: 9,
    moves: 25,
    targetNum: 0,
    targetCount: 0,
    iceTarget: 15,
    scoreTarget: 0,
    boostersLocked: false,
    field: [
      [3, 2, 1, 0, 0, 0, 0],
      [2, 3, 0, 0, 0, 0, -3],
      [1, 0, 0, 0, 0, -3, -3],
      [0, 0, 0, 0, -2, -2, -1],
      [0, 0, 0, -3, -2, -2, -4],
      [0, 0, -3, -3, -1, -4, -6],
    ],
  },
  // 第 10 关（紧凑步数合成 7）
  {
    level: 10,
    moves: 20,
    targetNum: 7,
    targetCount: 1,
    iceTarget: 0,
    scoreTarget: 0,
    boostersLocked: false,
    field: [
      [1, 2, 3, 4, 0, 0, 0],
      [2, 0, 0, 0, 0, 0, 5],
      [3, 0, 0, 0, 0, 0, 4],
      [4, 0, 0, 0, 0, 0, 3],
      [5, 0, 0, 0, 0, 0, 2],
      [0, 0, 0, 4, 3, 2, 1],
    ],
  },
];

export function getLevelConfig(levelNum) {
  if (levelNum <= ORIGINAL_LEVELS.length) {
    const raw = ORIGINAL_LEVELS[levelNum - 1];
    const isIceLevel = raw.iceTarget > 0 || raw.field.some((row) => row.some((v) => v < 0));
    return {
      ...raw,
      field: padFieldTo7x7(raw.field),
      isIceLevel,
      spawnCount: 3,
      maxSpawnNum: getMaxSpawnNum(levelNum, raw.targetNum || 8),
    };
  }

  // 第 11 关及以后：无尽渐进关卡
  const isIceLevel = levelNum % 3 === 0;
  const tier = Math.floor((levelNum - 1) / 3);
  const targetNum = Math.min(MAX_ITEM_LEVEL, 5 + (tier % 4)); // 5..8
  const targetCount = isIceLevel ? 1 : (levelNum % 2 === 0 ? 2 : 1);
  const iceTarget = isIceLevel ? Math.min(14, 6 + Math.floor(levelNum / 3) * 2) : 0;
  const maxSpawnNum = getMaxSpawnNum(levelNum, targetNum);
  const moves = 26 + targetNum * 2 + targetCount * 3 + (isIceLevel ? 6 : 0);

  return {
    level: levelNum,
    moves,
    targetNum,
    targetCount,
    iceTarget,
    scoreTarget: 0,
    isIceLevel,
    spawnCount: 3,
    maxSpawnNum,
    boostersLocked: false,
    field: null,
  };
}
