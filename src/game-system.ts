// Game state and logic for Neon Columns VR
import { createSystem, World } from '@iwsdk/core';

// ─── Constants ───
export const COLS = 6;
export const ROWS = 13;
export const NUM_COLORS = 6;
export const CELL_SIZE = 0.18;
export const BOARD_X_OFFSET = -(COLS * CELL_SIZE) / 2 + CELL_SIZE / 2;
export const BOARD_Y_OFFSET = -(ROWS * CELL_SIZE) / 2 + CELL_SIZE / 2;
export const BOARD_Z = -1.8;
export const DROP_INTERVAL_BASE = 1.0; // seconds per row at level 1
export const DROP_INTERVAL_MIN = 0.1;
export const LOCK_DELAY = 0.3;
export const MATCH_FLASH_TIME = 0.4;
export const GRAVITY_DELAY = 0.15;
export const MAGIC_JEWEL_INTERVAL = 30; // every N pieces
export const LINES_PER_LEVEL = 15;

// Colors: indices 0-5, -1 = empty, 7 = magic jewel
export const GEM_COLORS = [
  0x00ffff, // cyan
  0xff00ff, // magenta
  0x00ff88, // green
  0xffaa00, // orange
  0xff4466, // pink
  0x8866ff, // purple
];

export const GEM_COLOR_NAMES = ['Cyan', 'Magenta', 'Green', 'Orange', 'Pink', 'Purple'];

export const COLOR_SCHEMES: Record<string, { accent: number; floor: number; name: string }> = {
  cyan:    { accent: 0x00ffff, floor: 0x001a2a, name: 'Cyan' },
  green:   { accent: 0x00ff88, floor: 0x001a14, name: 'Green' },
  magenta: { accent: 0xff00ff, floor: 0x1a001a, name: 'Magenta' },
  gold:    { accent: 0xffcc00, floor: 0x1a1400, name: 'Gold' },
};

// ─── Types ───
export type GameMode = 'classic' | 'speed' | 'zen' | 'challenge';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface GameState {
  board: number[][]; // [row][col], -1 = empty, 0-5 = gem color index, 7 = magic
  currentPiece: number[] | null; // 3 color indices (top to bottom)
  currentCol: number;
  currentRow: number; // top of the 3-gem column (so gems occupy row, row+1, row+2)
  nextPiece: number[];
  score: number;
  level: number;
  linesCleared: number;
  totalGemsCleared: number;
  combo: number;
  maxCombo: number;
  chainCount: number; // current cascade chain count
  pieceCount: number;
  gameOver: boolean;
  paused: boolean;
  playing: boolean;
  mode: GameMode;
  difficulty: Difficulty;
  dropTimer: number;
  lockTimer: number;
  isLocking: boolean;
  matchPhase: boolean;
  matchFlashTimer: number;
  gravityPhase: boolean;
  gravityTimer: number;
  matchedCells: Set<string>;
  elapsedTime: number;
  speedTimeLimit: number;
  challengeMovesLeft: number;
  challengeMovesMax: number;
  colorScheme: string;
  soundEnabled: boolean;
  musicEnabled: boolean;
  softDropping: boolean;
  hardDropping: boolean;
}

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  unlocked: boolean;
}

export interface Stats {
  gamesPlayed: number;
  totalScore: number;
  totalGems: number;
  totalLines: number;
  bestScore: number;
  bestLevel: number;
  bestCombo: number;
  longestChain: number;
  byMode: Record<string, { played: number; bestScore: number }>;
  byDifficulty: Record<string, { played: number; bestScore: number }>;
}

// ─── Singleton State ───
export const state: GameState = {
  board: [],
  currentPiece: null,
  currentCol: 3,
  currentRow: 0,
  nextPiece: [],
  score: 0,
  level: 1,
  linesCleared: 0,
  totalGemsCleared: 0,
  combo: 0,
  maxCombo: 0,
  chainCount: 0,
  pieceCount: 0,
  gameOver: false,
  paused: false,
  playing: false,
  mode: 'classic',
  difficulty: 'medium',
  dropTimer: 0,
  lockTimer: 0,
  isLocking: false,
  matchPhase: false,
  matchFlashTimer: 0,
  gravityPhase: false,
  gravityTimer: 0,
  matchedCells: new Set(),
  elapsedTime: 0,
  speedTimeLimit: 120,
  challengeMovesLeft: 100,
  challengeMovesMax: 100,
  colorScheme: 'cyan',
  soundEnabled: true,
  musicEnabled: true,
  softDropping: false,
  hardDropping: false,
};

export const achievements: Achievement[] = [
  { id: 'first_match', name: 'First Match', desc: 'Clear your first gems', unlocked: false },
  { id: 'chain_2', name: 'Chain Reaction', desc: 'Get a 2x chain', unlocked: false },
  { id: 'chain_3', name: 'Triple Chain', desc: 'Get a 3x chain', unlocked: false },
  { id: 'chain_4', name: 'Quad Chain', desc: 'Get a 4x chain', unlocked: false },
  { id: 'chain_5', name: 'Mega Chain', desc: 'Get a 5+ chain', unlocked: false },
  { id: 'score_1000', name: 'Thousand Club', desc: 'Score 1,000 points', unlocked: false },
  { id: 'score_5000', name: 'High Roller', desc: 'Score 5,000 points', unlocked: false },
  { id: 'score_10000', name: 'Score Master', desc: 'Score 10,000 points', unlocked: false },
  { id: 'score_25000', name: 'Legend', desc: 'Score 25,000 points', unlocked: false },
  { id: 'level_5', name: 'Rising Star', desc: 'Reach level 5', unlocked: false },
  { id: 'level_10', name: 'Veteran', desc: 'Reach level 10', unlocked: false },
  { id: 'level_15', name: 'Elite', desc: 'Reach level 15', unlocked: false },
  { id: 'gems_50', name: 'Gem Collector', desc: 'Clear 50 gems total', unlocked: false },
  { id: 'gems_200', name: 'Gem Hoarder', desc: 'Clear 200 gems total', unlocked: false },
  { id: 'gems_500', name: 'Gem King', desc: 'Clear 500 gems total', unlocked: false },
  { id: 'magic_use', name: 'Magic Touch', desc: 'Use a Magic Jewel', unlocked: false },
  { id: 'all_modes', name: 'Versatile', desc: 'Play all 4 game modes', unlocked: false },
  { id: 'diagonal', name: 'Diagonal Master', desc: 'Clear a diagonal match', unlocked: false },
  { id: 'cross_match', name: 'Cross Match', desc: 'Clear 5+ gems in one match', unlocked: false },
  { id: 'speed_win', name: 'Speed Demon', desc: 'Score 5,000 in Speed mode', unlocked: false },
];

export let stats: Stats = {
  gamesPlayed: 0,
  totalScore: 0,
  totalGems: 0,
  totalLines: 0,
  bestScore: 0,
  bestLevel: 0,
  bestCombo: 0,
  longestChain: 0,
  byMode: {},
  byDifficulty: {},
};

// ─── Persistence ───
const STORAGE_KEY_STATS = 'neon-columns-stats';
const STORAGE_KEY_ACHV = 'neon-columns-achievements';
const STORAGE_KEY_SETTINGS = 'neon-columns-settings';

export function loadPersistence(): void {
  try {
    const s = localStorage.getItem(STORAGE_KEY_STATS);
    if (s) stats = { ...stats, ...JSON.parse(s) };
    const a = localStorage.getItem(STORAGE_KEY_ACHV);
    if (a) {
      const saved: Record<string, boolean> = JSON.parse(a);
      for (const ach of achievements) {
        if (saved[ach.id]) ach.unlocked = true;
      }
    }
    const settings = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (settings) {
      const p = JSON.parse(settings);
      if (p.colorScheme) state.colorScheme = p.colorScheme;
      if (typeof p.soundEnabled === 'boolean') state.soundEnabled = p.soundEnabled;
      if (typeof p.musicEnabled === 'boolean') state.musicEnabled = p.musicEnabled;
    }
  } catch { /* ignore */ }
}

export function saveStats(): void {
  try { localStorage.setItem(STORAGE_KEY_STATS, JSON.stringify(stats)); } catch { /* */ }
}

export function saveAchievements(): void {
  try {
    const map: Record<string, boolean> = {};
    for (const a of achievements) map[a.id] = a.unlocked;
    localStorage.setItem(STORAGE_KEY_ACHV, JSON.stringify(map));
  } catch { /* */ }
}

export function saveSettings(): void {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify({
      colorScheme: state.colorScheme,
      soundEnabled: state.soundEnabled,
      musicEnabled: state.musicEnabled,
    }));
  } catch { /* */ }
}

// ─── Event bus ───
type EventCallback = (...args: unknown[]) => void;
const listeners: Record<string, EventCallback[]> = {};

export function on(event: string, cb: EventCallback): void {
  if (!listeners[event]) listeners[event] = [];
  listeners[event].push(cb);
}

export function emit(event: string, ...args: unknown[]): void {
  for (const cb of listeners[event] || []) cb(...args);
}

// ─── Board Helpers ───
export function createEmptyBoard(): number[][] {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
}

export function generatePiece(): number[] {
  const numColors = state.difficulty === 'easy' ? 5 : state.difficulty === 'hard' ? 6 : 6;
  const piece = [
    Math.floor(Math.random() * numColors),
    Math.floor(Math.random() * numColors),
    Math.floor(Math.random() * numColors),
  ];
  return piece;
}

export function generateMagicPiece(): number[] {
  const numColors = state.difficulty === 'easy' ? 5 : 6;
  const piece = generatePiece();
  piece[Math.floor(Math.random() * 3)] = 7; // magic jewel
  return piece;
}

export function rotatePiece(): void {
  if (!state.currentPiece || state.matchPhase || state.gravityPhase) return;
  // Cycle: bottom moves to top, everything shifts down
  const [a, b, c] = state.currentPiece;
  state.currentPiece = [c, a, b];
  emit('piece_rotate');
}

export function canPlacePiece(col: number, row: number): boolean {
  // piece occupies row, row+1, row+2 (top to bottom)
  for (let i = 0; i < 3; i++) {
    const r = row + i;
    if (r < 0) continue; // above board is OK
    if (r >= ROWS || col < 0 || col >= COLS) return false;
    if (state.board[r][col] !== -1) return false;
  }
  return true;
}

export function getDropRow(): number {
  let row = state.currentRow;
  while (canPlacePiece(state.currentCol, row + 1)) {
    row++;
  }
  return row;
}

export function lockPiece(): void {
  if (!state.currentPiece) return;
  for (let i = 0; i < 3; i++) {
    const r = state.currentRow + i;
    if (r >= 0 && r < ROWS) {
      state.board[r][state.currentCol] = state.currentPiece[i];
    }
  }
  state.pieceCount++;
  state.currentPiece = null;
  state.isLocking = false;
  state.chainCount = 0;
  emit('piece_lock');

  // Start match checking
  checkMatches();
}

export function hardDrop(): void {
  if (!state.currentPiece || state.matchPhase || state.gravityPhase) return;
  const dropRow = getDropRow();
  state.currentRow = dropRow;
  emit('hard_drop');
  lockPiece();
}

export function getDropInterval(): number {
  const base = state.difficulty === 'easy' ? 1.2 : state.difficulty === 'hard' ? 0.7 : DROP_INTERVAL_BASE;
  const speed = base - (state.level - 1) * 0.06;
  return Math.max(DROP_INTERVAL_MIN, speed);
}

// ─── Match Detection ───
export function findMatches(): Set<string> {
  const matched = new Set<string>();
  const board = state.board;

  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c <= COLS - 3; c++) {
      if (board[r][c] >= 0 && board[r][c] < NUM_COLORS) {
        let count = 1;
        while (c + count < COLS && (board[r][c + count] === board[r][c] || board[r][c + count] === 7)) {
          count++;
        }
        if (count >= 3) {
          for (let k = 0; k < count; k++) matched.add(`${r},${c + k}`);
        }
      }
    }
  }

  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= ROWS - 3; r++) {
      if (board[r][c] >= 0 && board[r][c] < NUM_COLORS) {
        let count = 1;
        while (r + count < ROWS && (board[r + count][c] === board[r][c] || board[r + count][c] === 7)) {
          count++;
        }
        if (count >= 3) {
          for (let k = 0; k < count; k++) matched.add(`${r + k},${c}`);
        }
      }
    }
  }

  // Diagonal ↘
  for (let r = 0; r <= ROWS - 3; r++) {
    for (let c = 0; c <= COLS - 3; c++) {
      if (board[r][c] >= 0 && board[r][c] < NUM_COLORS) {
        let count = 1;
        while (r + count < ROWS && c + count < COLS &&
               (board[r + count][c + count] === board[r][c] || board[r + count][c + count] === 7)) {
          count++;
        }
        if (count >= 3) {
          for (let k = 0; k < count; k++) matched.add(`${r + k},${c + k}`);
        }
      }
    }
  }

  // Diagonal ↙
  for (let r = 0; r <= ROWS - 3; r++) {
    for (let c = 2; c < COLS; c++) {
      if (board[r][c] >= 0 && board[r][c] < NUM_COLORS) {
        let count = 1;
        while (r + count < ROWS && c - count >= 0 &&
               (board[r + count][c - count] === board[r][c] || board[r + count][c - count] === 7)) {
          count++;
        }
        if (count >= 3) {
          for (let k = 0; k < count; k++) matched.add(`${r + k},${c - k}`);
        }
      }
    }
  }

  // Magic jewel expansion: if a magic jewel (7) is in a match, also clear all gems of the matched color
  const magicCells = new Set<string>();
  for (const key of matched) {
    const [r, c] = key.split(',').map(Number);
    if (board[r][c] === 7) {
      magicCells.add(key);
    }
  }
  if (magicCells.size > 0) {
    // Find the non-magic color in the match containing the magic jewel
    for (const key of matched) {
      const [r, c] = key.split(',').map(Number);
      if (board[r][c] !== 7 && board[r][c] >= 0) {
        const color = board[r][c];
        // Clear all gems of this color
        for (let rr = 0; rr < ROWS; rr++) {
          for (let cc = 0; cc < COLS; cc++) {
            if (board[rr][cc] === color) {
              matched.add(`${rr},${cc}`);
            }
          }
        }
        emit('magic_clear', color);
        break;
      }
    }
  }

  // Check diagonal achievement
  // We can check by seeing if matched contains cells in diagonal pattern
  for (let r = 0; r <= ROWS - 3; r++) {
    for (let c = 0; c <= COLS - 3; c++) {
      if (matched.has(`${r},${c}`) && matched.has(`${r+1},${c+1}`) && matched.has(`${r+2},${c+2}`)) {
        unlockAchievement('diagonal');
      }
    }
    for (let c = 2; c < COLS; c++) {
      if (matched.has(`${r},${c}`) && matched.has(`${r+1},${c-1}`) && matched.has(`${r+2},${c-2}`)) {
        unlockAchievement('diagonal');
      }
    }
  }

  return matched;
}

export function checkMatches(): void {
  const matched = findMatches();
  if (matched.size > 0) {
    state.matchedCells = matched;
    state.matchPhase = true;
    state.matchFlashTimer = MATCH_FLASH_TIME;
    state.chainCount++;

    if (matched.size >= 5) unlockAchievement('cross_match');
    if (state.chainCount >= 2) unlockAchievement('chain_2');
    if (state.chainCount >= 3) unlockAchievement('chain_3');
    if (state.chainCount >= 4) unlockAchievement('chain_4');
    if (state.chainCount >= 5) unlockAchievement('chain_5');

    emit('match_found', matched.size, state.chainCount);
  } else {
    // No more matches — spawn next piece
    state.chainCount = 0;
    spawnNextPiece();
  }
}

export function clearMatches(): void {
  let cleared = 0;
  for (const key of state.matchedCells) {
    const [r, c] = key.split(',').map(Number);
    if (state.board[r][c] === 7) unlockAchievement('magic_use');
    state.board[r][c] = -1;
    cleared++;
  }
  state.matchedCells.clear();
  state.matchPhase = false;

  // Score: base * chain multiplier
  const chainMult = state.chainCount;
  const points = cleared * 10 * chainMult;
  state.score += points;
  state.totalGemsCleared += cleared;
  state.linesCleared += Math.floor(cleared / 3);
  state.combo = Math.max(state.combo, chainMult);
  state.maxCombo = Math.max(state.maxCombo, chainMult);

  // Level up
  const newLevel = Math.floor(state.linesCleared / LINES_PER_LEVEL) + 1;
  if (newLevel > state.level) {
    state.level = newLevel;
    emit('level_up', state.level);
  }

  // Achievement checks
  if (state.totalGemsCleared >= 1) unlockAchievement('first_match');
  if (state.totalGemsCleared >= 50) unlockAchievement('gems_50');
  if (state.totalGemsCleared >= 200) unlockAchievement('gems_200');
  if (state.totalGemsCleared >= 500) unlockAchievement('gems_500');
  if (state.score >= 1000) unlockAchievement('score_1000');
  if (state.score >= 5000) unlockAchievement('score_5000');
  if (state.score >= 10000) unlockAchievement('score_10000');
  if (state.score >= 25000) unlockAchievement('score_25000');
  if (state.level >= 5) unlockAchievement('level_5');
  if (state.level >= 10) unlockAchievement('level_10');
  if (state.level >= 15) unlockAchievement('level_15');
  if (state.mode === 'speed' && state.score >= 5000) unlockAchievement('speed_win');

  emit('gems_cleared', cleared, points, chainMult);

  // Start gravity phase
  state.gravityPhase = true;
  state.gravityTimer = GRAVITY_DELAY;
}

export function applyGravity(): boolean {
  let fell = false;
  for (let c = 0; c < COLS; c++) {
    for (let r = ROWS - 2; r >= 0; r--) {
      if (state.board[r][c] !== -1 && state.board[r + 1][c] === -1) {
        // Find lowest empty spot
        let target = r + 1;
        while (target + 1 < ROWS && state.board[target + 1][c] === -1) target++;
        state.board[target][c] = state.board[r][c];
        state.board[r][c] = -1;
        fell = true;
      }
    }
  }
  return fell;
}

export function spawnNextPiece(): void {
  const isMagicTurn = state.pieceCount > 0 && state.pieceCount % MAGIC_JEWEL_INTERVAL === 0;
  state.currentPiece = state.nextPiece;
  state.nextPiece = isMagicTurn ? generateMagicPiece() : generatePiece();
  state.currentCol = Math.floor(COLS / 2);
  state.currentRow = -2; // start above the board
  state.dropTimer = 0;
  state.isLocking = false;
  state.softDropping = false;

  // Check game over: can we place the piece?
  if (!canPlacePiece(state.currentCol, state.currentRow)) {
    endGame();
  }

  emit('piece_spawn');
}

export function startGame(mode: GameMode, difficulty: Difficulty): void {
  state.board = createEmptyBoard();
  state.currentPiece = null;
  state.score = 0;
  state.level = 1;
  state.linesCleared = 0;
  state.totalGemsCleared = 0;
  state.combo = 0;
  state.maxCombo = 0;
  state.chainCount = 0;
  state.pieceCount = 0;
  state.gameOver = false;
  state.paused = false;
  state.playing = true;
  state.mode = mode;
  state.difficulty = difficulty;
  state.dropTimer = 0;
  state.lockTimer = 0;
  state.isLocking = false;
  state.matchPhase = false;
  state.gravityPhase = false;
  state.matchedCells = new Set();
  state.elapsedTime = 0;
  state.softDropping = false;
  state.hardDropping = false;

  if (mode === 'speed') {
    state.speedTimeLimit = difficulty === 'easy' ? 180 : difficulty === 'hard' ? 90 : 120;
  }
  if (mode === 'challenge') {
    state.challengeMovesMax = difficulty === 'easy' ? 150 : difficulty === 'hard' ? 60 : 100;
    state.challengeMovesLeft = state.challengeMovesMax;
  }

  // Generate first two pieces
  state.nextPiece = generatePiece();
  spawnNextPiece();

  // Track modes played
  if (!stats.byMode[mode]) stats.byMode[mode] = { played: 0, bestScore: 0 };
  stats.byMode[mode].played++;

  emit('game_start', mode, difficulty);
}

export function endGame(): void {
  state.gameOver = true;
  state.playing = false;
  state.currentPiece = null;

  // Update stats
  stats.gamesPlayed++;
  stats.totalScore += state.score;
  stats.totalGems += state.totalGemsCleared;
  stats.totalLines += state.linesCleared;
  stats.bestScore = Math.max(stats.bestScore, state.score);
  stats.bestLevel = Math.max(stats.bestLevel, state.level);
  stats.bestCombo = Math.max(stats.bestCombo, state.maxCombo);
  stats.longestChain = Math.max(stats.longestChain, state.maxCombo);

  if (!stats.byMode[state.mode]) stats.byMode[state.mode] = { played: 0, bestScore: 0 };
  stats.byMode[state.mode].bestScore = Math.max(stats.byMode[state.mode].bestScore, state.score);

  if (!stats.byDifficulty[state.difficulty]) stats.byDifficulty[state.difficulty] = { played: 0, bestScore: 0 };
  stats.byDifficulty[state.difficulty].played++;
  stats.byDifficulty[state.difficulty].bestScore = Math.max(stats.byDifficulty[state.difficulty].bestScore, state.score);

  // Check all_modes achievement
  const modesPlayed = Object.keys(stats.byMode);
  if (modesPlayed.includes('classic') && modesPlayed.includes('speed') &&
      modesPlayed.includes('zen') && modesPlayed.includes('challenge')) {
    unlockAchievement('all_modes');
  }

  saveStats();
  saveAchievements();
  emit('game_over', state.score, state.level);
}

export function unlockAchievement(id: string): void {
  const ach = achievements.find(a => a.id === id);
  if (ach && !ach.unlocked) {
    ach.unlocked = true;
    saveAchievements();
    emit('achievement_unlocked', ach);
  }
}

// ─── Game System (per-frame update) ───
export class GameSystem extends createSystem({}) {
  private initialized = false;

  init() {
    loadPersistence();
    this.initialized = true;
    emit('system_ready');
  }

  update(delta: number) {
    if (!this.initialized || !state.playing || state.paused || state.gameOver) return;

    // Elapsed time
    state.elapsedTime += delta;

    // Speed mode timeout
    if (state.mode === 'speed' && state.elapsedTime >= state.speedTimeLimit) {
      endGame();
      return;
    }

    // Match flashing phase
    if (state.matchPhase) {
      state.matchFlashTimer -= delta;
      if (state.matchFlashTimer <= 0) {
        clearMatches();
      }
      return;
    }

    // Gravity phase
    if (state.gravityPhase) {
      state.gravityTimer -= delta;
      if (state.gravityTimer <= 0) {
        const fell = applyGravity();
        if (fell) {
          state.gravityTimer = GRAVITY_DELAY;
          emit('gravity_tick');
        } else {
          state.gravityPhase = false;
          // Check for more chain matches
          checkMatches();
        }
      }
      return;
    }

    // Normal piece drop
    if (!state.currentPiece) return;

    const interval = state.softDropping ? getDropInterval() * 0.1 : getDropInterval();
    state.dropTimer += delta;

    if (state.dropTimer >= interval) {
      state.dropTimer = 0;
      if (canPlacePiece(state.currentCol, state.currentRow + 1)) {
        state.currentRow++;
        state.isLocking = false;
        emit('piece_move');
      } else {
        // Can't move down — lock delay
        if (!state.isLocking) {
          state.isLocking = true;
          state.lockTimer = LOCK_DELAY;
        }
      }
    }

    // Lock delay
    if (state.isLocking) {
      state.lockTimer -= delta;
      if (state.lockTimer <= 0) {
        lockPiece();
        if (state.mode === 'challenge') {
          state.challengeMovesLeft--;
          if (state.challengeMovesLeft <= 0) {
            endGame();
          }
        }
      }
    }
  }
}
