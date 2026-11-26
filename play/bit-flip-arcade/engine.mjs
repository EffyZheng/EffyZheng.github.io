export const WORLD = Object.freeze({ width: 960, height: 540, lanes: 8, playerY: 477 });
export const DIFFICULTIES = Object.freeze({
  easy: Object.freeze({ spawnMs: 1850, speed: 58 }),
  standard: Object.freeze({ spawnMs: 1450, speed: 78 }),
  hard: Object.freeze({ spawnMs: 1150, speed: 98 }),
});
const laneX = lane => 118 + lane * 104;
const byteMask = 0xff;

export function formatByte(value) {
  const byte = value & byteMask;
  return { binary: byte.toString(2).padStart(8, '0'), hex: `0x${byte.toString(16).toUpperCase().padStart(2, '0')}` };
}

export function createGame({ seed = 1, mode = 'mixed', difficulty = 'standard' } = {}) {
  if (!Number.isInteger(seed)) throw new TypeError('Seed must be an integer.');
  if (!['binary', 'hex', 'mixed'].includes(mode)) throw new RangeError('Mode must be binary, hex, or mixed.');
  if (!Object.hasOwn(DIFFICULTIES, difficulty)) throw new RangeError('Unknown difficulty.');
  return {
    seed: seed >>> 0 || 0x6d2b79f5,
    mode,
    difficulty,
    elapsedMs: 0,
    nextSpawnMs: 800,
    nextId: 1,
    playerLane: 3,
    byte: 0,
    enemies: [],
    bullets: [],
    effects: [],
    score: 0,
    lives: 3,
    combo: 0,
    hits: 0,
    misses: 0,
    wave: 1,
    paused: false,
    over: false,
    started: false,
    message: 'Set the byte, choose a lane and fire when the target aligns.',
  };
}

function random(state) {
  let x = state.seed >>> 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  state.seed = x >>> 0 || 0x6d2b79f5;
  return state.seed / 0x100000000;
}

export function toggleBit(state, index) {
  if (!Number.isInteger(index) || index < 0 || index > 7) throw new RangeError('Bit index must be from 0 to 7.');
  return { ...state, byte: (state.byte ^ (1 << (7 - index))) & byteMask };
}

export function movePlayer(state, direction) {
  if (![-1, 1].includes(direction)) throw new RangeError('Direction must be -1 or 1.');
  return { ...state, playerLane: Math.max(0, Math.min(7, state.playerLane + direction)) };
}

export function startGame(state) {
  if (state.started && !state.over) return state;
  return { ...createGame({ seed: state.seed, mode: state.mode, difficulty: state.difficulty }), started: true, message: 'Targets inbound.' };
}

export function pauseGame(state) {
  if (!state.started || state.over) return state;
  const paused = !state.paused;
  return { ...state, paused, message: paused ? 'Game paused.' : 'Targets inbound.' };
}

export function fire(state) {
  if (!state.started || state.paused || state.over) return state;
  const bullet = { id: state.nextId, lane: state.playerLane, y: WORLD.playerY - 18, byte: state.byte };
  return { ...state, nextId: state.nextId + 1, bullets: [...state.bullets, bullet], message: `Fired ${formatByte(state.byte).hex} from lane ${state.playerLane + 1}.` };
}

function spawn(state, elapsedMs, speed) {
  const byte = 1 + Math.floor(random(state) * 255);
  const lane = Math.floor(random(state) * WORLD.lanes);
  let displayMode = state.mode;
  if (displayMode === 'mixed') displayMode = (state.nextId % 2) ? 'hex' : 'binary';
  const enemy = { id: state.nextId, lane, byte, y: -38, speed, displayMode, x: laneX(lane) };
  const gap = Math.max(520, DIFFICULTIES[state.difficulty].spawnMs - (state.wave - 1) * 82);
  return { ...state, nextId: state.nextId + 1, enemies: [...state.enemies, enemy], nextSpawnMs: elapsedMs + gap };
}

export function tick(inputState, dtMs) {
  if (!Number.isFinite(dtMs) || dtMs < 0) throw new RangeError('Frame duration must be a non-negative number.');
  if (!inputState.started || inputState.paused || inputState.over || dtMs === 0) return inputState;
  let state = { ...inputState, elapsedMs: inputState.elapsedMs + Math.min(dtMs, 50) };
  const base = DIFFICULTIES[state.difficulty].speed;
  const speed = base * (1 + (state.wave - 1) * 0.12);
  let enemies = state.enemies.map(e => ({ ...e, y: e.y + speed * Math.min(dtMs, 50) / 1000, speed }));
  let bullets = state.bullets.map(b => ({ ...b, y: b.y - 520 * Math.min(dtMs, 50) / 1000 }));
  const effects = state.effects.map(e => ({ ...e, age: e.age + Math.min(dtMs, 50) })).filter(e => e.age < 460);
  let score = state.score, lives = state.lives, combo = state.combo, hits = state.hits, misses = state.misses, nextId = state.nextId;
  let message = state.message;

  for (let bi = bullets.length - 1; bi >= 0; bi -= 1) {
    const bullet = bullets[bi];
    const ei = enemies.findIndex(e => e.lane === bullet.lane && Math.abs(e.y - bullet.y) < 34);
    if (ei < 0) continue;
    const enemy = enemies[ei]; bullets.splice(bi, 1);
    if (enemy.byte === bullet.byte) {
      enemies.splice(ei, 1); hits += 1; combo += 1;
      const multiplier = Math.min(4, 1 + Math.floor(combo / 3));
      score += 100 * multiplier;
      effects.push({ id: nextId++, lane: enemy.lane, y: enemy.y, age: 0, kind: 'hit' });
      message = `Direct hit · ${formatByte(enemy.byte).hex} · ×${multiplier}`;
    } else {
      effects.push({ id: nextId++, lane: enemy.lane, y: enemy.y, age: 0, kind: 'deflect' });
      message = `Code mismatch · target ${formatByte(enemy.byte).hex} · shot ${formatByte(bullet.byte).hex}`;
    }
  }

  for (let ei = enemies.length - 1; ei >= 0; ei -= 1) {
    if (enemies[ei].y < WORLD.height - 39) continue;
    const enemy = enemies[ei]; enemies.splice(ei, 1); lives -= 1; misses += 1; combo = 0;
    effects.push({ id: nextId++, lane: enemy.lane, y: WORLD.height - 45, age: 0, kind: 'miss' });
    message = lives ? `Target escaped · ${lives} ${lives === 1 ? 'life' : 'lives'} left.` : 'Game over · restart for another run.';
  }
  bullets = bullets.filter(b => b.y > -20);
  const wave = 1 + Math.floor(score / 500);
  state = { ...state, enemies, bullets, effects, score, lives, combo, hits, misses, wave, nextId, message, over: lives <= 0 };
  if (state.elapsedMs >= state.nextSpawnMs && !state.over) state = spawn(state, state.elapsedMs, speed);
  return state;
}

export function targetLabel(enemy) {
  const formatted = formatByte(enemy.byte);
  return enemy.displayMode === 'binary' ? formatted.binary : formatted.hex;
}

export function laneCenter(lane) {
  if (!Number.isInteger(lane) || lane < 0 || lane >= WORLD.lanes) throw new RangeError('Lane must be an integer from 0 to 7.');
  return laneX(lane);
}
