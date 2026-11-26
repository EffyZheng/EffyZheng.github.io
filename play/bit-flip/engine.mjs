export const BYTE_MASK = 0xff;
export const BIT_COUNT = 8;

export function toggleAt(byte, index) {
  if (!Number.isInteger(index) || index < 0 || index >= BIT_COUNT) {
    throw new RangeError('Bit index must be an integer from 0 to 7.');
  }
  // Position 0 is the leftmost (most-significant) displayed bit.
  const bit = BIT_COUNT - 1 - index;
  const left = (bit + 1) % BIT_COUNT;
  const right = (bit + BIT_COUNT - 1) % BIT_COUNT;
  const mask = (1 << bit) | (1 << left) | (1 << right);
  return (byte ^ mask) & BYTE_MASK;
}

export function makePuzzle(seed, scrambleLength = 7) {
  if (!Number.isInteger(seed)) throw new TypeError('Seed must be an integer.');
  if (!Number.isInteger(scrambleLength) || scrambleLength < 1 || scrambleLength > 32) {
    throw new RangeError('Scramble length must be between 1 and 32.');
  }
  let state = 0;
  let randomState = seed >>> 0 || 0x9e3779b9;
  for (let move = 0; move < scrambleLength; move += 1) {
    randomState ^= randomState << 13;
    randomState ^= randomState >>> 17;
    randomState ^= randomState << 5;
    state = toggleAt(state, randomState & 7);
  }
  if (state === 0) state = toggleAt(state, seed & 7);
  return state;
}

export function toBinary(byte) {
  return (byte & BYTE_MASK).toString(2).padStart(BIT_COUNT, '0');
}

export function toHex(byte) {
  return `0x${(byte & BYTE_MASK).toString(16).toUpperCase().padStart(2, '0')}`;
}

export function isSolved(byte) {
  return (byte & BYTE_MASK) === 0;
}
