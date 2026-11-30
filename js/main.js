import { ctx, SCREEN_WIDTH, SCREEN_HEIGHT, SAFE_TOP } from './render.js';
import {
  GRID_SIZE,
  FLYING_MERGE_COUNT,
  MAX_ITEM_LEVEL,
  BLOCKED_CELL,
  getItemScore,
  getLevelConfig,
  getDotStyle,
} from './levels.js';
import {
  createEmptyGrid,
  cloneGrid,
  getEmptyCells,
  getBoardMaxLevel,
  findPath,
  findMatchesAt,
  findAnyMatches,
  pickRandomSpawns,
  parsePresetField,
  generateFormedBoard,
} from './game/board.js';
import Music from './runtime/music.js';
import {
  roundRectPath,
  fillRoundRect,
  strokeRoundRect,
  drawCard3D,
  drawCuteBackground,
  drawStarIcon,
  drawDot,
  drawSelectionFrame,
  drawTutorialHand,
  drawLockBadge,
  drawTrashIcon,
  drawStopwatchIcon,
  drawUndoIcon,
  drawSoundIcon,
  drawIceCover,
  drawIceIcon,
  drawDeleteBadge,
  drawBlockedCell,
} from './ui/draw.js';

const SAVE_KEY = 'color_merge_lines_save_v1';

export default class Main {
  constructor() {
    this.music = new Music();
    this.levelNum = 1;
    this.score = 0;
    this.levelStartScore = 0;
    this.bestScore = 0;

    this.loadSave();
    this.computeLayout();

    this.state = 'playing'; // playing | animating | paused | won | lost
    this.selected = null;
    this.deleteMode = false;
    this.pulse = 0;
    this.bgTick = 0;
    this.aniId = 0;

    this.slideAnim = null;
    this.mergeAnim = null;
    this.spawnAnims = [];
    this.particles = [];
    this.floatingTexts = [];
    this.toast = null;
    this.invalidCell = null;

    this.loadLevel(this.levelNum);
    this.setupShare();
    this.bindTouch();
    this.aniId = requestAnimationFrame(this.loop.bind(this));
  }

  setupShare() {
    try {
      if (wx.onShareAppMessage) {
        wx.onShareAppMessage(() => ({
          title: `我在《数字升级挑战》闯到第 ${this.levelNum} 关，快来一起合成升级！`,
        }));
      }
      if (wx.onShareTimeline) {
        wx.onShareTimeline(() => ({
          title: `《数字升级挑战》已闯至第 ${this.levelNum} 关，得分 ${this.score}！`,
          query: `level=${this.levelNum}`,
        }));
      }
      if (wx.showShareMenu) {
        wx.showShareMenu({
          withShareTicket: true,
          menus: ['shareAppMessage', 'shareTimeline'],
        });
      }
    } catch (e) {}
  }

  loadSave() {
    try {
      const saved = wx.getStorageSync(SAVE_KEY);
      if (saved && typeof saved === 'object') {
        if (saved.level >= 1) this.levelNum = saved.level;
        if (saved.bestScore >= 0) this.bestScore = saved.bestScore;
        if (saved.levelStartScore >= 0 && this.levelNum > 1) {
          this.levelStartScore = saved.levelStartScore;
          this.score = this.levelStartScore;
        }
      }
    } catch (e) {}
  }

  saveProgress() {
    try {
      if (this.score > this.bestScore) this.bestScore = this.score;
      wx.setStorageSync(SAVE_KEY, {
        level: this.levelNum,
        bestScore: this.bestScore,
        levelStartScore: this.levelStartScore,
      });
    } catch (e) {}
  }

  computeLayout() {
    const topStart = SAFE_TOP + 14;

    // 棋盘尺寸与居中位置
    const maxBoardW = SCREEN_WIDTH - 28;
    const maxBoardH = SCREEN_HEIGHT - (topStart + 146) - 120;
    this.boardSize = Math.floor(Math.min(maxBoardW, maxBoardH, 410));
    this.cellSize = this.boardSize / GRID_SIZE;
    this.boardSize = this.cellSize * GRID_SIZE;
    this.boardX = Math.floor((SCREEN_WIDTH - this.boardSize) / 2);

    // 顶部栏（放在胶囊下方安全区，与棋盘左右对齐）
    this.topBarY = topStart + 38;
    this.pauseBtn = {
      cx: this.boardX + this.boardSize - 20,
      cy: this.topBarY + 18,
      r: 20,
    };
    this.soundBtn = {
      cx: this.boardX + this.boardSize - 68,
      cy: this.topBarY + 18,
      r: 20,
    };
    this.helpBtn = {
      cx: this.boardX + this.boardSize - 114,
      cy: this.topBarY + 18,
      r: 19,
    };

    // 任务与步数栏（紧贴棋盘上方，居中对齐）
    this.boardY = Math.floor(this.topBarY + 114 + Math.max(0, (maxBoardH - this.boardSize) / 2));
    this.hudY = this.boardY - 68;
    const hudGap = 12;
    const movesW = Math.floor(this.boardSize * 0.42);
    this.movesCard = {
      x: this.boardX,
      y: this.hudY,
      w: movesW,
      h: 54,
    };
    this.goalCard = {
      x: this.boardX + movesW + hudGap,
      y: this.hudY,
      w: this.boardSize - movesW - hudGap,
      h: 54,
    };

    // 底部 3 个可爱道具卡（与棋盘同宽居中）
    const boosterY = this.boardY + this.boardSize + 24;
    const gap = 14;
    const btnW = Math.floor((this.boardSize - gap * 2) / 3);
    const btnH = 74;

    this.boosterBtns = [
      {
        id: 'trash',
        label: '移除',
        bg: '#FFF5F5',
        lip: '#FFCDD2',
        accent: '#EF5350',
        x: this.boardX,
        y: boosterY,
        w: btnW,
        h: btnH,
      },
      {
        id: 'extraMoves',
        label: '+5步',
        bg: '#F0F7FF',
        lip: '#BBDEFB',
        accent: '#42A5F5',
        x: this.boardX + btnW + gap,
        y: boosterY,
        w: btnW,
        h: btnH,
      },
      {
        id: 'undo',
        label: '撤回',
        bg: '#F1FBF4',
        lip: '#C8E6C9',
        accent: '#66BB6A',
        x: this.boardX + (btnW + gap) * 2,
        y: boosterY,
        w: btnW,
        h: btnH,
      },
    ];
  }

  loadLevel(levelNum, isAdvance = false) {
    if (levelNum === 1 && !isAdvance) {
      this.score = 0;
      this.levelStartScore = 0;
    } else if (isAdvance) {
      this.levelStartScore = this.score;
    } else {
      this.score = this.levelStartScore;
    }

    this.levelNum = levelNum;
    this.levelCfg = getLevelConfig(levelNum);
    this.movesLeft = this.levelCfg.moves;
    this.levelScore = 0;
    this.targetProgress = 0;
    this.iceBroken = 0;
    this.selected = null;
    this.deleteMode = false;
    this.undoStack = [];
    this.slideAnim = null;
    this.mergeAnim = null;
    this.spawnAnims = [];
    this.invalidCell = null;
    this.state = 'playing';

    this.boosterCounts = this.levelCfg.isChallenge
      ? { trash: 2, extraMoves: 1, undo: 2 }
      : { trash: 1, extraMoves: 1, undo: 1 };

    this.flyingGrid = createEmptyGrid(false);
    if (this.levelCfg.field) {
      const parsed = parsePresetField(this.levelCfg.field);
      this.grid = parsed.grid;
      this.iceGrid = parsed.iceGrid;
      this.iceTotal = this.levelCfg.iceTarget || parsed.iceCount;
    } else {
      this.iceTotal = this.levelCfg.iceTarget || 0;
      const board = generateFormedBoard(this.levelCfg);
      this.grid = board.grid;
      this.iceGrid = board.iceGrid;
    }

    this.tutorialActive = Boolean(this.levelCfg.tutorial);
    this.maxSeenLevel = getBoardMaxLevel(this.grid);
    this.nextSpawns = [];
    this.refreshPreviewSpawns();
  }

  refreshPreviewSpawns() {
    this.nextSpawns = pickRandomSpawns(
      this.grid,
      this.levelCfg.spawnCount,
      this.maxSeenLevel,
      this.levelCfg.targetNum
    );
  }

  isLevelGoalMet() {
    const itemOk = this.levelCfg.targetCount <= 0 || this.targetProgress >= this.levelCfg.targetCount;
    const iceOk = this.iceTotal <= 0 || this.iceBroken >= this.iceTotal;
    const scoreOk = !this.levelCfg.scoreTarget || this.levelScore >= this.levelCfg.scoreTarget;
    return itemOk && iceOk && scoreOk;
  }

  pushUndoSnapshot() {
    this.undoStack.push({
      grid: cloneGrid(this.grid),
      iceGrid: cloneGrid(this.iceGrid),
      flyingGrid: cloneGrid(this.flyingGrid),
      nextSpawns: this.nextSpawns.map((s) => s.slice()),
      maxSeenLevel: this.maxSeenLevel,
      movesLeft: this.movesLeft,
      targetProgress: this.targetProgress,
      iceBroken: this.iceBroken,
      levelScore: this.levelScore,
      score: this.score,
    });
    if (this.undoStack.length > 20) this.undoStack.shift();
  }

  showToast(text) {
    this.toast = { text, timer: 90 };
  }

  bindTouch() {
    wx.onTouchStart((e) => {
      if (!e.touches || !e.touches.length) return;
      const { clientX: x, clientY: y } = e.touches[0];
      this.handleTap(x, y);
    });
  }

  hitRect(x, y, rect) {
    return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  hitCircle(x, y, cx, cy, r) {
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  }

  handleTap(x, y) {
    if (this.state === 'help') {
      this.handleHelpTap(x, y);
      return;
    }
    if (this.state === 'paused') {
      this.handlePauseTap(x, y);
      return;
    }
    if (this.state === 'won' || this.state === 'lost') {
      this.handleEndTap(x, y);
      return;
    }
    if (this.state === 'animating') return;

    if (this.hitCircle(x, y, this.pauseBtn.cx, this.pauseBtn.cy, this.pauseBtn.r + 6)) {
      this.state = 'paused';
      return;
    }

    if (this.hitCircle(x, y, this.soundBtn.cx, this.soundBtn.cy, this.soundBtn.r + 6)) {
      const muted = this.music.toggleMute();
      this.showToast(muted ? '已静音' : '音效已开启');
      return;
    }

    if (this.hitCircle(x, y, this.helpBtn.cx, this.helpBtn.cy, this.helpBtn.r + 6)) {
      this.state = 'help';
      return;
    }

    for (const btn of this.boosterBtns) {
      if (this.hitRect(x, y, btn)) {
        this.handleBoosterTap(btn.id);
        return;
      }
    }

    if (
      x >= this.boardX &&
      x < this.boardX + this.boardSize &&
      y >= this.boardY &&
      y < this.boardY + this.boardSize
    ) {
      const c = Math.floor((x - this.boardX) / this.cellSize);
      const r = Math.floor((y - this.boardY) / this.cellSize);
      this.handleCellTap(r, c);
    }
  }

  handleBoosterTap(id) {
    if (this.levelCfg.boostersLocked) {
      this.showToast('第 2 关解锁道具');
      return;
    }

    if (id === 'trash') {
      if (this.deleteMode) {
        this.deleteMode = false;
        this.showToast('已取消移除');
        return;
      }
      if (this.boosterCounts.trash <= 0) {
        this.showToast('移除次数已用完');
        return;
      }
      this.deleteMode = true;
      this.selected = null;
      this.showToast('请点击要移除的棋子');
    } else if (id === 'extraMoves') {
      if (this.boosterCounts.extraMoves <= 0) {
        this.showToast('加步次数已用完');
        return;
      }
      this.boosterCounts.extraMoves--;
      this.movesLeft += 5;
      this.music.playMerge();
      this.floatingTexts.push({
        x: this.movesCard.x + this.movesCard.w / 2,
        y: this.movesCard.y,
        text: '+5 步',
        color: '#2E9E44',
        timer: 55,
      });
    } else if (id === 'undo') {
      if (this.boosterCounts.undo <= 0) {
        this.showToast('撤回次数已用完');
        return;
      }
      if (!this.undoStack.length) {
        this.showToast('没有可撤回的步骤');
        return;
      }
      const snap = this.undoStack.pop();
      this.grid = snap.grid;
      this.iceGrid = snap.iceGrid;
      this.flyingGrid = snap.flyingGrid;
      this.nextSpawns = snap.nextSpawns;
      this.maxSeenLevel = snap.maxSeenLevel;
      this.movesLeft = snap.movesLeft;
      this.targetProgress = snap.targetProgress;
      this.iceBroken = snap.iceBroken;
      this.levelScore = snap.levelScore;
      this.score = snap.score;
      this.selected = null;
      this.deleteMode = false;
      this.boosterCounts.undo--;
      this.music.playMove();
      this.showToast('已撤回上一步');
    }
  }

  handleCellTap(r, c) {
    const val = this.grid[r][c];

    if (val === BLOCKED_CELL) {
      this.invalidCell = { r, c, timer: 16 };
      this.showToast(this.deleteMode ? '障碍石块不可移除' : '障碍石块不可移动');
      return;
    }

    if (this.deleteMode) {
      if (val > 0) {
        this.pushUndoSnapshot();
        this.grid[r][c] = 0;
        this.flyingGrid[r][c] = false;
        if (this.iceGrid[r][c]) {
          this.iceGrid[r][c] = false;
          this.iceBroken++;
          this.spawnBurst(r, c, '#81D4FA', 10);
        }
        this.boosterCounts.trash--;
        this.deleteMode = false;
        this.music.playMove();
        this.spawnBurst(r, c, getDotStyle(val).fill, 10);
      } else {
        this.deleteMode = false;
      }
      return;
    }

    if (val > 0) {
      if (this.iceGrid[r][c]) {
        this.invalidCell = { r, c, timer: 18 };
        this.showToast('被冰冻了，连线合并即可破冰！');
        return;
      }
      if (this.selected && this.selected[0] === r && this.selected[1] === c) {
        this.selected = null;
      } else {
        this.selected = [r, c];
        this.music.playSelect();
      }
      return;
    }

    if (this.selected) {
      const [sr, sc] = this.selected;
      const isFlying = this.flyingGrid[sr][sc];
      const path = findPath(this.grid, sr, sc, r, c, isFlying);
      if (!path) {
        this.invalidCell = { r, c, timer: 20 };
        this.showToast('路径被挡住了');
        return;
      }

      this.pushUndoSnapshot();
      const movingNum = this.grid[sr][sc];
      this.grid[sr][sc] = 0;
      this.flyingGrid[sr][sc] = false;
      this.selected = null;
      this.movesLeft = Math.max(0, this.movesLeft - 1);
      if (this.tutorialActive) this.tutorialActive = false;

      this.music.playMove();
      this.state = 'animating';
      this.slideAnim = {
        from: [sr, sc],
        path,
        num: movingNum,
        isFlying,
        stepIdx: 0,
        stepProgress: 0,
      };
    }
  }

  handlePauseTap(x, y) {
    const modal = this.getModalRect(268, 264);
    const btnW = 196;
    const btnH = 44;
    const bx = modal.x + (modal.w - btnW) / 2;

    const resumeBtn = { x: bx, y: modal.y + 78, w: btnW, h: btnH };
    const restartBtn = { x: bx, y: modal.y + 136, w: btnW, h: btnH };
    const resetBtn = { x: bx, y: modal.y + 194, w: btnW, h: btnH };

    if (this.hitRect(x, y, resumeBtn)) {
      this.state = 'playing';
    } else if (this.hitRect(x, y, restartBtn)) {
      this.loadLevel(this.levelNum, false);
    } else if (this.hitRect(x, y, resetBtn)) {
      this.loadLevel(1, false);
      this.saveProgress();
    }
  }

  handleEndTap(x, y) {
    const modal = this.getModalRect(268, 224);
    const btnW = 186;
    const btnH = 46;
    const bx = modal.x + (modal.w - btnW) / 2;
    const actionBtn = { x: bx, y: modal.y + 150, w: btnW, h: btnH };

    if (this.hitRect(x, y, actionBtn)) {
      if (this.state === 'won') {
        this.loadLevel(this.levelNum + 1, true);
        this.saveProgress();
      } else {
        this.loadLevel(this.levelNum, false);
      }
    }
  }

  getModalRect(w, h) {
    return {
      x: (SCREEN_WIDTH - w) / 2,
      y: (SCREEN_HEIGHT - h) / 2,
      w,
      h,
    };
  }

  cellCenter(r, c) {
    return [
      this.boardX + (c + 0.5) * this.cellSize,
      this.boardY + (r + 0.5) * this.cellSize,
    ];
  }

  spawnBurst(r, c, color, count = 12) {
    const [cx, cy] = this.cellCenter(r, c);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 1.6 + Math.random() * 2.8;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 3 + Math.random() * 3,
        color,
        life: 1,
      });
    }
  }

  startMerge(match, needsSpawnAfter) {
    for (const [mr, mc] of match.cells) {
      this.grid[mr][mc] = 0;
      this.flyingGrid[mr][mc] = false;
      if (this.iceGrid[mr][mc]) {
        this.iceGrid[mr][mc] = false;
        this.iceBroken++;
        this.spawnBurst(mr, mc, '#81D4FA', 10);
      }
    }
    this.mergeAnim = {
      cells: match.cells,
      anchor: match.anchor,
      oldNum: match.num,
      newNum: Math.min(MAX_ITEM_LEVEL, match.num + 1),
      progress: 0,
      needsSpawnAfter,
    };
    this.music.playMerge();
  }

  triggerSpawns() {
    const toSpawn = this.nextSpawns.length > 0
      ? this.nextSpawns
      : pickRandomSpawns(this.grid, this.levelCfg.spawnCount, this.maxSeenLevel, this.levelCfg.targetNum);

    let spawnedAny = false;
    for (const [r, c, num] of toSpawn) {
      if (this.grid[r][c] === 0) {
        this.grid[r][c] = num;
        this.spawnAnims.push({ r, c, num, progress: 0 });
        spawnedAny = true;
      }
    }
    this.nextSpawns = [];
    this.refreshPreviewSpawns();

    if (!spawnedAny) {
      this.finishTurn();
    }
  }

  finishTurn() {
    if (this.isLevelGoalMet()) {
      this.state = 'won';
      this.saveProgress();
      return;
    }
    if (this.movesLeft <= 0 || getEmptyCells(this.grid).length === 0) {
      this.state = 'lost';
      return;
    }
    this.state = 'playing';
  }

  update() {
    this.pulse += 0.08;
    this.bgTick += 0.02;

    if (this.toast) {
      this.toast.timer--;
      if (this.toast.timer <= 0) this.toast = null;
    }
    if (this.invalidCell) {
      this.invalidCell.timer--;
      if (this.invalidCell.timer <= 0) this.invalidCell = null;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= 0.04;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y -= 0.8;
      ft.timer--;
      if (ft.timer <= 0) this.floatingTexts.splice(i, 1);
    }

    if (this.slideAnim) {
      const speed = Math.min(0.45, 0.24 + this.slideAnim.path.length * 0.03);
      this.slideAnim.stepProgress += speed;
      while (this.slideAnim && this.slideAnim.stepProgress >= 1) {
        this.slideAnim.stepProgress -= 1;
        this.slideAnim.stepIdx++;
        if (this.slideAnim.stepIdx >= this.slideAnim.path.length) {
          const [destR, destC] = this.slideAnim.path[this.slideAnim.path.length - 1];
          this.grid[destR][destC] = this.slideAnim.num;
          this.slideAnim = null;

          const match = findMatchesAt(this.grid, destR, destC);
          if (match) {
            this.startMerge(match, true);
          } else {
            this.triggerSpawns();
          }
          break;
        }
      }
      return;
    }

    if (this.mergeAnim) {
      this.mergeAnim.progress += 0.075;
      if (this.mergeAnim.progress >= 1) {
        const [ar, ac] = this.mergeAnim.anchor;
        const oldNum = this.mergeAnim.oldNum;
        const newNum = this.mergeAnim.newNum;
        const count = this.mergeAnim.cells.length;
        const needsSpawnAfter = this.mergeAnim.needsSpawnAfter;
        this.grid[ar][ac] = newNum;
        if (newNum > this.maxSeenLevel) {
          this.maxSeenLevel = newNum;
        }
        if (count >= FLYING_MERGE_COUNT) {
          this.flyingGrid[ar][ac] = true;
        }
        this.mergeAnim = null;

        const gained = getItemScore(oldNum, count);
        this.score += gained;
        this.levelScore += gained;
        if (this.levelCfg.targetNum > 0 && newNum === this.levelCfg.targetNum) {
          this.targetProgress++;
        }

        const [cx, cy] = this.cellCenter(ar, ac);
        this.spawnBurst(ar, ac, getDotStyle(newNum).fill, 14);
        this.floatingTexts.push({
          x: cx,
          y: cy - 10,
          text: count >= FLYING_MERGE_COUNT ? `+${gained} 飞行!` : `+${gained}`,
          color: count >= FLYING_MERGE_COUNT ? '#0288D1' : '#FF7043',
          timer: 45,
        });

        const chainMatch = findMatchesAt(this.grid, ar, ac);
        if (chainMatch) {
          this.startMerge(chainMatch, needsSpawnAfter);
        } else if (this.isLevelGoalMet()) {
          this.finishTurn();
        } else if (needsSpawnAfter) {
          this.triggerSpawns();
        } else {
          const anyMatch = findAnyMatches(this.grid);
          if (anyMatch) {
            this.startMerge(anyMatch, false);
          } else {
            this.finishTurn();
          }
        }
      }
      return;
    }

    if (this.spawnAnims.length > 0) {
      let allDone = true;
      for (const sa of this.spawnAnims) {
        sa.progress = Math.min(1, sa.progress + 0.12);
        if (sa.progress < 1) allDone = false;
      }
      if (allDone) {
        this.spawnAnims = [];
        const anyMatch = findAnyMatches(this.grid);
        if (anyMatch) {
          this.startMerge(anyMatch, false);
        } else {
          this.finishTurn();
        }
      }
    }
  }

  render() {
    drawCuteBackground(ctx, SCREEN_WIDTH, SCREEN_HEIGHT, this.bgTick);

    this.renderTopBar();
    this.renderHudCards();
    this.renderBoard();
    this.renderBoosters();
    this.renderParticlesAndTexts();

    if (this.tutorialActive && this.state === 'playing') {
      this.renderTutorial();
    }
    if (this.toast) {
      this.renderToast();
    }
    if (this.state === 'paused') {
      this.renderPauseModal();
    } else if (this.state === 'help') {
      this.renderHelpModal();
    } else if (this.state === 'won' || this.state === 'lost') {
      this.renderEndModal();
    }
  }

  renderTopBar() {
    ctx.save();
    const y = this.topBarY;
    const pillH = 36;

    // 关卡胶囊（破冰关用冰蓝，挑战关用紫金）
    const isChallenge = this.levelCfg.isChallenge;
    const isIce = this.levelCfg.isIceLevel;
    const lvlW = isChallenge && isIce ? 122 : (isChallenge || isIce ? 108 : 96);
    const pillBg = isChallenge && !isIce ? '#AB47BC' : (isIce ? '#4FC3F7' : '#FF8A65');
    const pillLip = isChallenge && !isIce ? '#7B1FA2' : (isIce ? '#039BE5' : '#E66840');
    drawCard3D(ctx, this.boardX, y, lvlW, pillH, 18, pillBg, pillLip);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lvlLabel = isChallenge && isIce
      ? `第${this.levelNum}关·破冰挑战`
      : isChallenge
        ? `第${this.levelNum}关·挑战`
        : isIce
          ? `第${this.levelNum}关·破冰`
          : `第 ${this.levelNum} 关`;
    ctx.fillText(lvlLabel, this.boardX + lvlW / 2, y + pillH / 2 + 1);

    // 分数胶囊
    const scoreX = this.boardX + lvlW + 8;
    const scoreW = Math.max(72, this.boardSize - lvlW - 150);
    drawCard3D(ctx, scoreX, y, scoreW, pillH, 18, '#FFFFFF', '#E6DCD1', '#F0E6DC');
    drawStarIcon(ctx, scoreX + 18, y + pillH / 2, 7.5, '#FFB300');
    ctx.fillStyle = '#5D4037';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${this.score}`, scoreX + 31, y + pillH / 2 + 1);

    // 玩法说明圆形按钮 (?)
    const hb = this.helpBtn;
    ctx.beginPath();
    ctx.arc(hb.cx, hb.cy + 3, hb.r, 0, Math.PI * 2);
    ctx.fillStyle = '#E6DCD1';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hb.cx, hb.cy, hb.r, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#F0E6DC';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#6D4C41';
    ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', hb.cx, hb.cy + 1);

    // 静音圆形按钮
    const sb = this.soundBtn;
    ctx.beginPath();
    ctx.arc(sb.cx, sb.cy + 3, sb.r, 0, Math.PI * 2);
    ctx.fillStyle = '#E6DCD1';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sb.cx, sb.cy, sb.r, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#F0E6DC';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawSoundIcon(ctx, sb.cx, sb.cy, this.music.muted, '#6D4C41');

    // 暂停圆形按钮
    const { cx, cy, r } = this.pauseBtn;
    ctx.beginPath();
    ctx.arc(cx, cy + 3, r, 0, Math.PI * 2);
    ctx.fillStyle = '#E6DCD1';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#F0E6DC';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    fillRoundRect(ctx, cx - 5.5, cy - 6.5, 4, 13, 2, '#6D4C41');
    fillRoundRect(ctx, cx + 1.5, cy - 6.5, 4, 13, 2, '#6D4C41');
    ctx.restore();
  }

  renderHudCards() {
    // 剩余步数卡片
    const mc = this.movesCard;
    const lowMoves = this.movesLeft <= 5;
    drawCard3D(
      ctx,
      mc.x,
      mc.y,
      mc.w,
      mc.h,
      16,
      lowMoves ? '#FFF0F0' : '#FFFFFF',
      lowMoves ? '#FFCDD2' : '#E6DCD1',
      lowMoves ? '#EF9A9A' : '#F2EAE1'
    );

    ctx.save();
    ctx.fillStyle = '#8D6E63';
    ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('剩余步数', mc.x + mc.w / 2, mc.y + 15);

    ctx.fillStyle = lowMoves ? '#E53935' : '#4E342E';
    ctx.font = 'bold 21px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`${this.movesLeft}`, mc.x + mc.w / 2, mc.y + 37);
    ctx.restore();

    // 本关目标卡片（兼容：合成目标 / 破冰目标 / 分数目标 / 双目标）
    const gc = this.goalCard;
    drawCard3D(ctx, gc.x, gc.y, gc.w, gc.h, 16, '#FFFFFF', '#E6DCD1', '#F2EAE1');

    const hasItemGoal = this.levelCfg.targetCount > 0;
    const hasIceGoal = this.iceTotal > 0;
    const hasScoreGoal = this.levelCfg.scoreTarget > 0;
    const goalDone = !hasItemGoal || this.targetProgress >= this.levelCfg.targetCount;
    const iceDone = !hasIceGoal || this.iceBroken >= this.iceTotal;
    const scoreDone = !hasScoreGoal || this.levelScore >= this.levelCfg.scoreTarget;

    if (hasItemGoal && hasIceGoal) {
      const midX = gc.x + gc.w * 0.5;
      drawDot(ctx, gc.x + 22, gc.y + gc.h / 2, 13, this.levelCfg.targetNum);

      ctx.save();
      ctx.fillStyle = goalDone ? '#2E9E44' : '#4E342E';
      ctx.font = 'bold 15px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${this.targetProgress}/${this.levelCfg.targetCount}`, gc.x + 40, gc.y + gc.h / 2 + 1);

      drawIceIcon(ctx, midX + 4, gc.y + gc.h / 2 - 11, 24, 22);
      ctx.fillStyle = iceDone ? '#2E9E44' : '#0288D1';
      ctx.fillText(`${this.iceBroken}/${this.iceTotal}`, midX + 33, gc.y + gc.h / 2 + 1);
      ctx.restore();
    } else if (hasScoreGoal && hasIceGoal) {
      const midX = gc.x + gc.w * 0.54;
      drawStarIcon(ctx, gc.x + 20, gc.y + gc.h / 2, 10, '#FFB300');

      ctx.save();
      ctx.fillStyle = scoreDone ? '#2E9E44' : '#4E342E';
      ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${this.levelScore}/${this.levelCfg.scoreTarget}`, gc.x + 34, gc.y + gc.h / 2 + 1);

      drawIceIcon(ctx, midX + 2, gc.y + gc.h / 2 - 10, 22, 20);
      ctx.fillStyle = iceDone ? '#2E9E44' : '#0288D1';
      ctx.fillText(`${this.iceBroken}/${this.iceTotal}`, midX + 28, gc.y + gc.h / 2 + 1);
      ctx.restore();
    } else if (hasIceGoal) {
      ctx.save();
      ctx.fillStyle = '#8D6E63';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('破冰目标', gc.x + 14, gc.y + 15);

      ctx.fillStyle = iceDone ? '#2E9E44' : '#0288D1';
      ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`${this.iceBroken} / ${this.iceTotal}`, gc.x + 14, gc.y + 37);
      ctx.restore();
      drawIceIcon(ctx, gc.x + gc.w - 44, gc.y + gc.h / 2 - 13, 28, 26);
    } else if (hasScoreGoal) {
      ctx.save();
      ctx.fillStyle = '#8D6E63';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('本关目标分', gc.x + 14, gc.y + 15);

      ctx.fillStyle = scoreDone ? '#2E9E44' : '#4E342E';
      ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`${this.levelScore} / ${this.levelCfg.scoreTarget}`, gc.x + 14, gc.y + 37);
      ctx.restore();
      drawStarIcon(ctx, gc.x + gc.w - 28, gc.y + gc.h / 2, 13, '#FFB300');
    } else {
      ctx.save();
      ctx.fillStyle = '#8D6E63';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('本关目标', gc.x + 14, gc.y + 15);

      ctx.fillStyle = goalDone ? '#2E9E44' : '#4E342E';
      ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(`${this.targetProgress} / ${this.levelCfg.targetCount}`, gc.x + 14, gc.y + 37);
      ctx.restore();

      drawDot(ctx, gc.x + gc.w - 30, gc.y + gc.h / 2, 17, this.levelCfg.targetNum);
    }
  }

  renderBoard() {
    // 可爱奶油白外框 + 立体底边
    drawCard3D(
      ctx,
      this.boardX - 8,
      this.boardY - 8,
      this.boardSize + 16,
      this.boardSize + 16,
      20,
      '#FFFFFF',
      '#E2D4C5',
      '#EFE5DA'
    );

    ctx.save();
    roundRectPath(ctx, this.boardX, this.boardY, this.boardSize, this.boardSize, 13);
    ctx.clip();

    // 7x7 暖白/浅米棋盘格
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cx = this.boardX + c * this.cellSize;
        const cy = this.boardY + r * this.cellSize;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#FFFDF9' : '#F3ECE4';
        ctx.fillRect(cx, cy, this.cellSize + 0.5, this.cellSize + 0.5);

        if (this.invalidCell && this.invalidCell.r === r && this.invalidCell.c === c) {
          ctx.fillStyle = 'rgba(239, 59, 54, 0.25)';
          ctx.fillRect(cx, cy, this.cellSize, this.cellSize);
        }
      }
    }
    ctx.restore();

    const dotRadius = this.cellSize * 0.37;

    // 绘制下一回合预告小圆点（空格中显示）
    for (const [pr, pc, pnum] of this.nextSpawns) {
      if (this.grid[pr][pc] !== 0) continue;
      const [pcx, pcy] = this.cellCenter(pr, pc);
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.arc(pcx, pcy, this.cellSize * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = getDotStyle(pnum).fill;
      ctx.fill();
      ctx.restore();
    }

    if (this.selected) {
      const [sr, sc] = this.selected;
      drawSelectionFrame(
        ctx,
        this.boardX + sc * this.cellSize,
        this.boardY + sr * this.cellSize,
        this.cellSize,
        this.pulse
      );
      // 选中飞行棋子时，所有空位高亮可飞落点
      if (this.flyingGrid[sr][sc]) {
        ctx.save();
        ctx.strokeStyle = 'rgba(66, 165, 245, 0.55)';
        ctx.fillStyle = 'rgba(129, 212, 250, 0.22)';
        ctx.lineWidth = 1.5;
        const ringR = this.cellSize * (0.24 + Math.sin(this.pulse * 2) * 0.03);
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            if (this.grid[r][c] === 0) {
              const [fx, fy] = this.cellCenter(r, c);
              ctx.beginPath();
              ctx.arc(fx, fy, ringR, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
    }

    const spawnMap = new Map();
    for (const sa of this.spawnAnims) {
      spawnMap.set(`${sa.r},${sa.c}`, sa.progress);
    }

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const num = this.grid[r][c];
        if (num <= 0) continue;
        if (num === BLOCKED_CELL) {
          drawBlockedCell(
            ctx,
            this.boardX + c * this.cellSize,
            this.boardY + r * this.cellSize,
            this.cellSize
          );
          continue;
        }
        const [cx, cy] = this.cellCenter(r, c);
        let scale = 1;
        const sp = spawnMap.get(`${r},${c}`);
        if (sp !== undefined) {
          scale = sp < 0.7 ? (sp / 0.7) * 1.12 : 1.12 - ((sp - 0.7) / 0.3) * 0.12;
        }
        if (this.deleteMode) {
          scale *= 1 + Math.sin(this.pulse * 3.5 + r * 0.7 + c * 0.9) * 0.045;
        }
        drawDot(ctx, cx, cy, dotRadius, num, scale, 1, this.flyingGrid[r][c], this.pulse);
        if (this.iceGrid[r][c]) {
          drawIceCover(
            ctx,
            this.boardX + c * this.cellSize,
            this.boardY + r * this.cellSize,
            this.cellSize
          );
        }
        if (this.deleteMode) {
          drawDeleteBadge(ctx, cx, cy, dotRadius, this.pulse);
        }
      }
    }

    if (this.deleteMode) {
      ctx.save();
      const tipY = this.boardY + this.boardSize + 112;
      fillRoundRect(ctx, this.boardX + 12, tipY - 15, this.boardSize - 24, 30, 15, '#EF5350');
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('点击任意棋子即可移除（再点移除按钮取消）', SCREEN_WIDTH / 2, tipY);
      ctx.restore();
    }

    if (this.slideAnim) {
      const { from, path, stepIdx, stepProgress, num, isFlying } = this.slideAnim;
      const prev = stepIdx === 0 ? from : path[stepIdx - 1];
      const next = path[stepIdx];
      const [x1, y1] = this.cellCenter(prev[0], prev[1]);
      const [x2, y2] = this.cellCenter(next[0], next[1]);
      const cx = x1 + (x2 - x1) * stepProgress;
      const cy = y1 + (y2 - y1) * stepProgress;
      drawDot(ctx, cx, cy, dotRadius, num, 1.06, 1, isFlying, this.pulse);
    }

    if (this.mergeAnim) {
      const { cells, anchor, oldNum, newNum, progress } = this.mergeAnim;
      const [ax, ay] = this.cellCenter(anchor[0], anchor[1]);
      if (progress < 0.55) {
        const t = progress / 0.55;
        for (const [mr, mc] of cells) {
          const [mx, my] = this.cellCenter(mr, mc);
          const x = mx + (ax - mx) * t;
          const y = my + (ay - my) * t;
          drawDot(ctx, x, y, dotRadius, oldNum, 1 - t * 0.25, 1 - t * 0.2);
        }
      } else {
        const t = (progress - 0.55) / 0.45;
        const scale = t < 0.6 ? (t / 0.6) * 1.2 : 1.2 - ((t - 0.6) / 0.4) * 0.2;
        drawDot(ctx, ax, ay, dotRadius, newNum, scale);
      }
    }
  }

  renderBoosters() {
    const locked = this.levelCfg.boostersLocked;
    for (const btn of this.boosterBtns) {
      const isActive = btn.id === 'trash' && this.deleteMode;
      drawCard3D(
        ctx,
        btn.x,
        btn.y,
        btn.w,
        btn.h,
        16,
        isActive ? '#FFEBEE' : btn.bg,
        btn.lip,
        isActive ? '#EF5350' : '#FFFFFF'
      );

      // 圆形图标底托
      const iconCx = btn.x + btn.w / 2;
      const iconCy = btn.y + 27;
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, 16, 0, Math.PI * 2);
      ctx.fillStyle = locked ? '#D7CCC8' : btn.accent;
      ctx.fill();

      if (btn.id === 'trash') drawTrashIcon(ctx, iconCx, iconCy, '#FFFFFF');
      if (btn.id === 'extraMoves') drawStopwatchIcon(ctx, iconCx, iconCy, '#FFFFFF');
      if (btn.id === 'undo') drawUndoIcon(ctx, iconCx, iconCy, '#FFFFFF');

      ctx.save();
      ctx.fillStyle = locked ? '#A1887F' : '#5D4037';
      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + 57);
      ctx.restore();

      // 右上角数量徽章或锁定角标
      if (locked) {
        drawLockBadge(ctx, btn.x + btn.w - 10, btn.y + 10, 10);
      } else {
        const count = this.boosterCounts[btn.id];
        ctx.save();
        ctx.beginPath();
        ctx.arc(btn.x + btn.w - 10, btn.y + 10, 10, 0, Math.PI * 2);
        ctx.fillStyle = count > 0 ? btn.accent : '#BDBDBD';
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(count), btn.x + btn.w - 10, btn.y + 10.5);
        ctx.restore();
      }
    }
  }

  renderTutorial() {
    const { from, to, hint } = this.levelCfg.tutorial;
    const isFromSelected = this.selected && this.selected[0] === from[0] && this.selected[1] === from[1];
    const targetCell = isFromSelected ? to : from;

    const tx = this.boardX + targetCell[1] * this.cellSize;
    const ty = this.boardY + targetCell[0] * this.cellSize;
    drawSelectionFrame(ctx, tx, ty, this.cellSize, this.pulse * 1.4);

    if (isFromSelected) {
      const [cx, cy] = this.cellCenter(to[0], to[1]);
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = '#FF7043';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, this.cellSize * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const [hx, hy] = this.cellCenter(targetCell[0], targetCell[1]);
    drawTutorialHand(ctx, hx + 6, hy + 22, Math.sin(this.pulse * 1.6) * 4);

    ctx.save();
    const hintY = this.boardY + this.boardSize + 112;
    fillRoundRect(ctx, this.boardX, hintY - 16, this.boardSize, 32, 16, 'rgba(93, 64, 55, 0.82)');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 12px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint, SCREEN_WIDTH / 2, hintY);
    ctx.restore();
  }

  renderParticlesAndTexts() {
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.timer / 20);
      ctx.fillStyle = ft.color;
      ctx.font = 'bold 18px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  renderToast() {
    const w = Math.min(SCREEN_WIDTH - 48, 240);
    const h = 36;
    const x = (SCREEN_WIDTH - w) / 2;
    const y = this.boardY + this.boardSize / 2 - h / 2;
    ctx.save();
    ctx.globalAlpha = Math.min(1, this.toast.timer / 20);
    fillRoundRect(ctx, x, y, w, h, 18, 'rgba(93, 64, 55, 0.88)');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '14px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.toast.text, SCREEN_WIDTH / 2, y + h / 2);
    ctx.restore();
  }

  renderPauseModal() {
    ctx.fillStyle = 'rgba(78, 52, 46, 0.45)';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    const modal = this.getModalRect(268, 264);
    drawCard3D(ctx, modal.x, modal.y, modal.w, modal.h, 22, '#FFFFFF', '#E2D4C5');

    ctx.save();
    ctx.fillStyle = '#5D4037';
    ctx.font = 'bold 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('游戏暂停', SCREEN_WIDTH / 2, modal.y + 42);

    const btnW = 196;
    const btnH = 44;
    const bx = modal.x + (modal.w - btnW) / 2;

    drawCard3D(ctx, bx, modal.y + 78, btnW, btnH, 14, '#66BB6A', '#43A047');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText('继续游戏', SCREEN_WIDTH / 2, modal.y + 78 + btnH / 2);

    drawCard3D(ctx, bx, modal.y + 136, btnW, btnH, 14, '#42A5F5', '#1E88E5');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('重新开始本关', SCREEN_WIDTH / 2, modal.y + 136 + btnH / 2);

    drawCard3D(ctx, bx, modal.y + 194, btnW, btnH, 14, '#FF8A65', '#E66840');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('回到第 1 关', SCREEN_WIDTH / 2, modal.y + 194 + btnH / 2);
    ctx.restore();
  }

  renderEndModal() {
    ctx.fillStyle = 'rgba(78, 52, 46, 0.48)';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    const modal = this.getModalRect(268, 224);
    drawCard3D(ctx, modal.x, modal.y, modal.w, modal.h, 22, '#FFFFFF', '#E2D4C5');

    const isWon = this.state === 'won';
    ctx.save();
    ctx.fillStyle = isWon ? '#43A047' : '#EF5350';
    ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isWon ? '关卡完成！' : '步数用尽', SCREEN_WIDTH / 2, modal.y + 48);

    ctx.fillStyle = '#5D4037';
    ctx.font = '16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`当前分数：${this.score}`, SCREEN_WIDTH / 2, modal.y + 92);
    ctx.fillStyle = '#8D6E63';
    ctx.font = '13px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(`最高分数：${Math.max(this.score, this.bestScore)}`, SCREEN_WIDTH / 2, modal.y + 118);

    const btnW = 186;
    const btnH = 46;
    const bx = modal.x + (modal.w - btnW) / 2;
    drawCard3D(
      ctx,
      bx,
      modal.y + 150,
      btnW,
      btnH,
      14,
      isWon ? '#66BB6A' : '#EF5350',
      isWon ? '#43A047' : '#D32F2F'
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 17px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(isWon ? '下一关' : '再试一次', SCREEN_WIDTH / 2, modal.y + 150 + btnH / 2);
    ctx.restore();
  }

  handleHelpTap(x, y) {
    const modal = this.getModalRect(Math.min(316, SCREEN_WIDTH - 28), 388);
    const btnW = 186;
    const btnH = 44;
    const bx = modal.x + (modal.w - btnW) / 2;
    const closeBtn = { x: bx, y: modal.y + modal.h - 64, w: btnW, h: btnH };
    if (this.hitRect(x, y, closeBtn) || !this.hitRect(x, y, modal)) {
      this.state = 'playing';
    }
  }

  renderHelpModal() {
    ctx.fillStyle = 'rgba(78, 52, 46, 0.48)';
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    const modal = this.getModalRect(Math.min(316, SCREEN_WIDTH - 28), 388);
    drawCard3D(ctx, modal.x, modal.y, modal.w, modal.h, 22, '#FFFFFF', '#E2D4C5');

    ctx.save();
    ctx.fillStyle = '#5D4037';
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('《数字升级挑战》玩法说明', SCREEN_WIDTH / 2, modal.y + 38);

    const items = [
      {
        title: '1. 连线合并升级',
        desc1: '点击选中数字再点空位移动，横/竖/斜',
        desc2: '连成 3 个及以上同数字即可合并升级。',
        icon: 'dot',
      },
      {
        title: '2. 5连诞生飞翼棋子',
        desc1: '单次合并 5 个及以上会生成飞翼棋子，',
        desc2: '可无视路径阻挡直接飞往任意空位！',
        icon: 'flying',
      },
      {
        title: '3. 破冰与过关目标',
        desc1: '冰冻棋子不可移动，需在其旁凑三连',
        desc2: '破冰；达成合成/破冰/目标分即可过关。',
        icon: 'ice',
      },
      {
        title: '4. 实用道具助力',
        desc1: '第 2 关起解锁「移除」「+5步」「撤回」',
        desc2: '道具，空格小圆点会预告下回合落子。',
        icon: 'booster',
      },
    ];

    let rowY = modal.y + 76;
    const iconCx = modal.x + 38;
    const textX = modal.x + 68;

    for (const item of items) {
      fillRoundRect(ctx, modal.x + 16, rowY - 12, modal.w - 32, 58, 12, '#FFF9F4');

      if (item.icon === 'dot') {
        drawDot(ctx, iconCx, rowY + 17, 14, 3);
      } else if (item.icon === 'flying') {
        drawDot(ctx, iconCx, rowY + 17, 12, 5, 1, 1, true, this.pulse);
      } else if (item.icon === 'ice') {
        drawIceIcon(ctx, iconCx - 13, rowY + 4, 26, 24);
      } else {
        ctx.beginPath();
        ctx.arc(iconCx, rowY + 17, 14, 0, Math.PI * 2);
        ctx.fillStyle = '#42A5F5';
        ctx.fill();
        drawStopwatchIcon(ctx, iconCx, rowY + 17, '#FFFFFF');
      }

      ctx.fillStyle = '#4E342E';
      ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.title, textX, rowY + 3);

      ctx.fillStyle = '#795548';
      ctx.font = '11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(item.desc1, textX, rowY + 21);
      ctx.fillText(item.desc2, textX, rowY + 36);

      rowY += 66;
    }

    const btnW = 186;
    const btnH = 44;
    const bx = modal.x + (modal.w - btnW) / 2;
    const by = modal.y + modal.h - 64;
    drawCard3D(ctx, bx, by, btnW, btnH, 14, '#66BB6A', '#43A047');
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('我知道了', SCREEN_WIDTH / 2, by + btnH / 2);
    ctx.restore();
  }

  loop() {
    this.update();
    this.render();
    this.aniId = requestAnimationFrame(this.loop.bind(this));
  }
}
