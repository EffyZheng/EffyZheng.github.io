import test from 'node:test';
import assert from 'node:assert/strict';
import { isSolved, makePuzzle, toBinary, toHex, toggleAt } from '../play/bit-flip/engine.mjs';

test('toggle changes the chosen bit and its wrapped ring neighbors', () => {
  const expected = ['11000001', '11100000', '01110000', '00111000', '00011100', '00001110', '00000111', '10000011'];
  expected.forEach((pattern, index) => assert.equal(toBinary(toggleAt(0, index)), pattern));
});

test('the same ring operation is its own inverse', () => {
  for (let byte = 0; byte <= 0xff; byte += 1) {
    for (let index = 0; index < 8; index += 1) {
      assert.equal(toggleAt(toggleAt(byte, index), index), byte);
    }
  }
});

test('puzzle generation is deterministic, non-empty and byte-bounded', () => {
  for (const seed of [0, 1, 42, 0xffffffff, -12]) {
    const first = makePuzzle(seed);
    assert.equal(first, makePuzzle(seed));
    assert.ok(first > 0 && first <= 0xff);
    assert.equal(isSolved(first), false);
  }
});

test('puzzle states are reachable from the target', () => {
  const reachable = new Set([0]);
  const queue = [0];
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    for (let index = 0; index < 8; index += 1) {
      const next = toggleAt(queue[cursor], index);
      if (!reachable.has(next)) { reachable.add(next); queue.push(next); }
    }
  }
  for (const seed of Array.from({length: 500}, (_, index) => index - 100)) {
    assert.ok(reachable.has(makePuzzle(seed)));
  }
});

test('readouts represent the same byte', () => {
  assert.equal(toBinary(0x5a), '01011010');
  assert.equal(toHex(0x5a), '0x5A');
  assert.equal(isSolved(0), true);
  assert.equal(isSolved(0x10), false);
});

test('invalid bit indexes and scramble lengths fail explicitly', () => {
  assert.throws(() => toggleAt(0, 8), RangeError);
  assert.throws(() => toggleAt(0, -1), RangeError);
  assert.throws(() => makePuzzle(1, 0), RangeError);
  assert.throws(() => makePuzzle(1, 33), RangeError);
});
