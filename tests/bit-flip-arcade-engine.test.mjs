import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, fire, formatByte, laneCenter, movePlayer, pauseGame, startGame, targetLabel, tick, toggleBit } from '../play/bit-flip-arcade/engine.mjs';

test('byte controls convert binary to hexadecimal and toggle the requested bit', () => {
  let state = createGame({ seed: 3 });
  for (const bit of [0, 2, 4, 6]) state = toggleBit(state, bit);
  assert.equal(formatByte(state.byte).binary, '10101010');
  assert.equal(formatByte(state.byte).hex, '0xAA');
});

test('seeded target streams and modes are reproducible', () => {
  const run = () => advance(startGame(createGame({ seed: 44, mode: 'mixed' })), 850);
  const a = run(), b = run();
  assert.deepEqual(a.enemies, b.enemies);
  assert.equal(targetLabel(a.enemies[0]), targetLabel(b.enemies[0]));
  assert.ok(['binary', 'hex'].includes(a.enemies[0].displayMode));
});

test('binary and hex challenge modes keep the displayed target representation', () => {
  const binary = advance(startGame(createGame({ seed: 5, mode: 'binary' })), 850);
  const hex = advance(startGame(createGame({ seed: 5, mode: 'hex' })), 850);
  assert.match(targetLabel(binary.enemies[0]), /^[01]{8}$/);
  assert.match(targetLabel(hex.enemies[0]), /^0x[0-9A-F]{2}$/);
});

test('movement is bounded to eight lanes and emits a real projectile', () => {
  let state = startGame(createGame());
  for (let i = 0; i < 10; i += 1) state = movePlayer(state, -1);
  assert.equal(state.playerLane, 0);
  state = movePlayer(state, 1);
  assert.equal(fire(state).bullets.length, 1);
  assert.equal(fire(pauseGame(state)).bullets.length, 0);
});

test('targets lose a life on escape and matching shots score with combo progression', () => {
  let missed = startGame(createGame({ seed: 21, difficulty: 'hard' }));
  missed = advance(missed, 8000);
  assert.ok(missed.lives < 3);
  assert.ok(missed.misses > 0);

  let hit = startGame(createGame({ seed: 21 }));
  hit = { ...hit, enemies: [{ id: 90, lane: hit.playerLane, byte: hit.byte, y: 432, x: laneCenter(hit.playerLane), speed: 0, displayMode: 'hex' }], bullets: [{ id: 91, lane: hit.playerLane, byte: hit.byte, y: 452 }] };
  hit = tick(hit, 50);
  assert.equal(hit.hits, 1);
  assert.equal(hit.score, 100);
  assert.equal(hit.combo, 1);
  assert.equal(hit.effects.at(-1).kind, 'hit');
});

test('third consecutive hit raises the multiplier and crossing 500 raises the wave', () => {
  let state = startGame(createGame({ seed: 13 }));
  state = { ...state, score: 400, combo: 2, enemies: [{ id: 7, lane: state.playerLane, byte: state.byte, y: 432, x: laneCenter(state.playerLane), speed: 0, displayMode: 'hex' }], bullets: [{ id: 8, lane: state.playerLane, byte: state.byte, y: 452 }] };
  state = tick(state, 50);
  assert.equal(state.combo, 3);
  assert.equal(state.score, 600);
  assert.equal(state.wave, 2);
});

test('a mismatched shot consumes the projectile but does not score or destroy its target', () => {
  let state = startGame(createGame({ seed: 7 }));
  state = { ...state, byte: 0, enemies: [{ id: 3, lane: state.playerLane, byte: 1, y: 432, x: laneCenter(state.playerLane), speed: 0, displayMode: 'hex' }], bullets: [{ id: 4, lane: state.playerLane, byte: 0, y: 452 }] };
  state = tick(state, 50);
  assert.equal(state.score, 0);
  assert.equal(state.hits, 0);
  assert.equal(state.enemies.length, 1);
  assert.equal(state.bullets.length, 0);
  assert.equal(state.effects.at(-1).kind, 'deflect');
});

test('the last escaped target ends the run and terminal state remains stable', () => {
  let state = startGame(createGame({ seed: 9, difficulty: 'easy' }));
  state = { ...state, lives: 1, enemies: [{ id: 50, lane: 0, byte: 1, y: 499, x: laneCenter(0), speed: 0, displayMode: 'hex' }] };
  state = tick(state, 50);
  assert.equal(state.lives, 0);
  assert.equal(state.over, true);
  assert.deepEqual(tick(state, 50), state);
});

test('pause freezes the simulation and invalid configuration is rejected', () => {
  const state = startGame(createGame({ seed: 8 }));
  const paused = pauseGame(state);
  assert.deepEqual(tick(paused, 50), paused);
  assert.throws(() => createGame({ mode: 'training' }), /Mode/);
  assert.throws(() => toggleBit(state, 8), /bit/i);
  assert.throws(() => movePlayer(state, 0), /Direction/);
});

function advance(state, milliseconds) {
  for (let left = milliseconds; left > 0; left -= 50) state = tick(state, Math.min(50, left));
  return state;
}
