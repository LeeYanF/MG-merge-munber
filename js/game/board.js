import { GRID_SIZE, ITEM_ODDS, BLOCKED_CELL } from '../levels.js';

const DIRS_4 = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const LINE_AXES = [
  [0, 1],  // 水平
  [1, 0],  // 垂直
  [1, 1],  // 主对角线
  [1, -1], // 副对角线
];

export function createEmptyGrid(fillValue = 0) {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(fillValue));
}

export function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

export function inBounds(r, c) {
  return r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE;
}

export function getEmptyCells(grid) {
  const empty = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r][c] === 0) empty.push([r, c]);
    }
  }
  return empty;
}

export function getBoardMaxLevel(grid) {
  let maxLvl = 1;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const v = grid[r][c];
      if (v > maxLvl && v !== BLOCKED_CELL) maxLvl = v;
    }
  }
  return maxLvl;
}

/**
 * 4 方向 BFS 寻路；若为飞行棋子，则可直接飞往任意空位
 */
export function findPath(grid, startR, startC, endR, endC, isFlying = false) {
  if (!inBounds(endR, endC) || grid[endR][endC] !== 0) return null;
  if (startR === endR && startC === endC) return null;

  if (isFlying) {
    return [[endR, endC]];
  }

  const visited = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(false));
  const parent = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  const queue = [[startR, startC]];
  visited[startR][startC] = true;

  let head = 0;
  while (head < queue.length) {
    const [r, c] = queue[head++];
    if (r === endR && c === endC) {
      const path = [];
      let cur = [endR, endC];
      while (cur && !(cur[0] === startR && cur[1] === startC)) {
        path.push(cur);
        cur = parent[cur[0]][cur[1]];
      }
      path.reverse();
      return path;
    }

    for (let i = 0; i < DIRS_4.length; i++) {
      const nr = r + DIRS_4[i][0];
      const nc = c + DIRS_4[i][1];
      if (inBounds(nr, nc) && !visited[nr][nc] && grid[nr][nc] === 0) {
        visited[nr][nc] = true;
        parent[nr][nc] = [r, c];
        queue.push([nr, nc]);
      }
    }
  }
  return null;
}

/**
 * 检测以 (anchorR, anchorC) 为中心是否形成 >=3 个同数字连线（横/竖/斜）
 */
export function findMatchesAt(grid, anchorR, anchorC) {
  const num = grid[anchorR][anchorC];
  if (!num || num === BLOCKED_CELL) return null;

  const matchedMap = new Map();
  let hasLine = false;

  for (let a = 0; a < LINE_AXES.length; a++) {
    const [dr, dc] = LINE_AXES[a];
    const line = [[anchorR, anchorC]];

    let r = anchorR + dr;
    let c = anchorC + dc;
    while (inBounds(r, c) && grid[r][c] === num) {
      line.push([r, c]);
      r += dr;
      c += dc;
    }

    r = anchorR - dr;
    c = anchorC - dc;
    while (inBounds(r, c) && grid[r][c] === num) {
      line.push([r, c]);
      r -= dr;
      c -= dc;
    }

    if (line.length >= 3) {
      hasLine = true;
      for (let i = 0; i < line.length; i++) {
        const key = `${line[i][0]},${line[i][1]}`;
        matchedMap.set(key, line[i]);
      }
    }
  }

  if (!hasLine) return null;
  return {
    num,
    anchor: [anchorR, anchorC],
    cells: Array.from(matchedMap.values()),
  };
}

export function findAnyMatches(grid) {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const v = grid[r][c];
      if (v > 0 && v !== BLOCKED_CELL) {
        const match = findMatchesAt(grid, r, c);
        if (match) return match;
      }
    }
  }
  return null;
}

function pickWeightedNum(maxNum) {
  const cap = Math.max(1, Math.min(maxNum, ITEM_ODDS.length));
  let total = 0;
  for (let i = 0; i < cap; i++) total += ITEM_ODDS[i];
  if (total <= 0) return 1;
  let roll = Math.random() * total;
  for (let i = 0; i < cap; i++) {
    roll -= ITEM_ODDS[i];
    if (roll <= 0) return i + 1;
  }
  return 1;
}

/**
 * 在空位随机生成若干数字棋子（严格小于目标数字，权重遵循原版 ITEM_ODDS）
 */
export function pickRandomSpawns(grid, count, maxNum, targetNum = 8) {
  const cap = targetNum > 0 ? Math.min(maxNum, targetNum - 1) : maxNum;
  const effectiveMax = Math.max(1, cap);
  const empty = getEmptyCells(grid);
  const spawns = [];
  const n = Math.min(count, empty.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(Math.random() * empty.length);
    const [r, c] = empty.splice(idx, 1)[0];
    spawns.push([r, c, pickWeightedNum(effectiveMax)]);
  }
  return spawns;
}

/**
 * 从原版 field 矩阵解析棋盘与冰冻层（正数=普通棋子，负数=冰冻棋子）
 */
export function parsePresetField(field) {
  const grid = createEmptyGrid(0);
  const iceGrid = createEmptyGrid(false);
  let iceCount = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const v = (field[r] && field[r][c]) || 0;
      if (v > 0) {
        grid[r][c] = v;
      } else if (v < 0) {
        grid[r][c] = Math.abs(v);
        iceGrid[r][c] = true;
        iceCount++;
      }
    }
  }
  return { grid, iceGrid, iceCount };
}

// 6 套对称阵型模板：{ obstacles: 障碍候选点, slots: 棋子/冰块优先落位点 }
const FORMATION_TEMPLATES = [
  // 0: 回字阵
  {
    obstacles: [[3, 3], [1, 1], [1, 5], [5, 1], [5, 5], [3, 0], [3, 6]],
    slots: [
      [0, 1], [0, 3], [0, 5], [1, 3], [2, 2], [2, 4], [3, 1], [3, 5],
      [4, 2], [4, 4], [5, 3], [6, 1], [6, 3], [6, 5], [2, 0], [4, 6],
    ],
  },
  // 1: 十字阵
  {
    obstacles: [[2, 2], [2, 4], [4, 2], [4, 4], [0, 3], [6, 3]],
    slots: [
      [0, 0], [0, 6], [1, 3], [2, 3], [3, 1], [3, 2], [3, 4], [3, 5],
      [4, 3], [5, 3], [6, 0], [6, 6], [1, 1], [1, 5], [5, 1], [5, 5],
    ],
  },
  // 2: 对角阶梯阵
  {
    obstacles: [[1, 5], [5, 1], [2, 4], [4, 2], [0, 6], [6, 0]],
    slots: [
      [0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [0, 2],
      [2, 0], [1, 3], [3, 1], [3, 5], [5, 3], [4, 6], [6, 4], [2, 6],
    ],
  },
  // 3: 四角围城阵
  {
    obstacles: [[0, 3], [6, 3], [3, 0], [3, 6], [2, 3], [4, 3]],
    slots: [
      [0, 0], [0, 1], [1, 0], [0, 5], [0, 6], [1, 6], [5, 0], [6, 0],
      [6, 1], [5, 6], [6, 5], [6, 6], [2, 2], [2, 4], [4, 2], [4, 4],
    ],
  },
  // 4: 沙漏阵
  {
    obstacles: [[3, 1], [3, 5], [2, 0], [2, 6], [4, 0], [4, 6]],
    slots: [
      [0, 1], [0, 2], [0, 4], [0, 5], [1, 2], [1, 4], [2, 3], [3, 3],
      [4, 3], [5, 2], [5, 4], [6, 1], [6, 2], [6, 4], [6, 5], [1, 0],
    ],
  },
  // 5: 双翼阵
  {
    obstacles: [[1, 3], [5, 3], [0, 3], [6, 3], [3, 2], [3, 4]],
    slots: [
      [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [2, 0], [4, 0], [1, 5],
      [2, 5], [3, 5], [4, 5], [5, 5], [2, 6], [4, 6], [0, 1], [6, 5],
    ],
  },
];

/**
 * 基于对称阵型模板生成第 11 关及以后的棋盘（含障碍石块、冰块与无初始三连棋子）
 */
export function generateFormedBoard(cfg) {
  const {
    initialCount = 12,
    maxSpawnNum = 4,
    iceTarget = 0,
    iceMaxNum = 2,
    blockedCount = 0,
    targetNum = 8,
    templateIndex = 0,
  } = cfg;

  const tpl = FORMATION_TEMPLATES[templateIndex % FORMATION_TEMPLATES.length];
  const cap = targetNum > 0 ? Math.min(maxSpawnNum, targetNum - 1) : maxSpawnNum;
  const effectiveMax = Math.max(1, cap);
  const effectiveIceMax = Math.max(1, Math.min(iceMaxNum, effectiveMax));

  const grid = createEmptyGrid(0);
  const iceGrid = createEmptyGrid(false);

  // 1. 放置对称障碍石块
  for (let i = 0; i < Math.min(blockedCount, tpl.obstacles.length); i++) {
    const [r, c] = tpl.obstacles[i];
    grid[r][c] = BLOCKED_CELL;
  }

  // 2. 优先在阵型槽位放置棋子与冰块（避免初始三连）
  const placedCells = [];
  const tryPlace = (r, c, isIce) => {
    if (grid[r][c] !== 0) return false;
    const maxN = isIce ? effectiveIceMax : effectiveMax;
    for (let t = 0; t < 8; t++) {
      const num = pickWeightedNum(maxN);
      grid[r][c] = num;
      if (!findMatchesAt(grid, r, c)) {
        if (isIce) iceGrid[r][c] = true;
        placedCells.push([r, c]);
        return true;
      }
      grid[r][c] = 0;
    }
    return false;
  };

  for (let i = 0; i < tpl.slots.length && placedCells.length < Math.max(initialCount, iceTarget); i++) {
    const [r, c] = tpl.slots[i];
    tryPlace(r, c, placedCells.length < iceTarget);
  }

  // 3. 若槽位不足，随机补齐剩余所需冰块与初始棋子
  let attempts = 0;
  const totalNeeded = Math.max(initialCount, iceTarget + 4);
  while (placedCells.length < totalNeeded && attempts < 240) {
    attempts++;
    const r = Math.floor(Math.random() * GRID_SIZE);
    const c = Math.floor(Math.random() * GRID_SIZE);
    tryPlace(r, c, placedCells.length < iceTarget);
  }

  return { grid, iceGrid };
}
