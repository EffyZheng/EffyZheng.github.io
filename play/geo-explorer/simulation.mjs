const DIRECTIONS = Object.freeze({
  north: [-1, 0], east: [0, 1], south: [1, 0], west: [0, -1],
});
const FEATURE_TYPES = new Set(['M', 'L', 'C']);

export function parseWorld(rows) {
  if (!Array.isArray(rows) || rows.length === 0 || !rows.every(row => typeof row === 'string' && row.length === rows[0].length)) {
    throw new TypeError('World rows must be a non-empty rectangle.');
  }
  if (/[^.#~MLC]/.test(rows.join(''))) throw new TypeError('World contains an unknown terrain symbol.');
  return { rows: [...rows], width: rows[0].length, height: rows.length };
}

export function createSimulation(rows, start = { row: 0, col: 0 }) {
  const world = parseWorld(rows);
  if (!Number.isInteger(start.row) || !Number.isInteger(start.col) || start.row < 0 || start.row >= world.height || start.col < 0 || start.col >= world.width || world.rows[start.row][start.col] === '#') {
    throw new RangeError('Rover start must be a traversable cell inside the world.');
  }
  const startKey = `${start.row},${start.col}`;
  const visited = new Set([startKey]);
  const discovered = new Set();
  const route = [startKey];
  const initialTile = world.rows[start.row][start.col];
  if (FEATURE_TYPES.has(initialTile)) discovered.add(startKey);
  let position = { ...start };
  let energy = 0;
  let moves = 0;
  let blocked = 0;

  function snapshot(message = '') {
    return {
      position: { ...position },
      visited: [...visited],
      discovered: [...discovered],
      route: [...route],
      energy,
      moves,
      blocked,
      message,
    };
  }

  function move(direction) {
    const delta = DIRECTIONS[direction];
    if (!delta) throw new TypeError('Direction must be north, east, south, or west.');
    const row = (position.row + delta[0] + world.height) % world.height;
    const col = (position.col + delta[1] + world.width) % world.width;
    const tile = world.rows[row][col];
    if (tile === '#') {
      blocked += 1;
      return snapshot(`Blocked by water at ${row},${col}.`);
    }
    position = { row, col };
    const key = `${row},${col}`;
    route.push(key);
    visited.add(key);
    moves += 1;
    energy += tile === '~' ? 3 : 1;
    if (FEATURE_TYPES.has(tile)) discovered.add(key);
    return snapshot(`Moved ${direction} to ${row},${col}.`);
  }

  function reset() {
    position = { ...start };
    energy = 0;
    moves = 0;
    blocked = 0;
    visited.clear();
    visited.add(startKey);
    discovered.clear();
    if (FEATURE_TYPES.has(initialTile)) discovered.add(startKey);
    route.length = 0;
    route.push(startKey);
    return snapshot('Mission reset.');
  }

  return { world, move, reset, snapshot };
}
