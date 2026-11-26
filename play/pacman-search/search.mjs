const DIRECTIONS = [
  [-1, 0],
  [0, 1],
  [1, 0],
  [0, -1],
];

export function parseMaze(rows) {
  if (!Array.isArray(rows) || rows.length === 0 || !rows.every(row => typeof row === 'string' && row.length === rows[0].length)) {
    throw new TypeError('Maze rows must be a non-empty rectangular string array.');
  }
  const flat = rows.join('');
  if (/[^# .~SG]/.test(flat) || (flat.match(/S/g) ?? []).length !== 1 || (flat.match(/G/g) ?? []).length !== 1) {
    throw new TypeError('Maze needs exactly one S, one G, and only #, space, ., or ~ cells.');
  }
  const width = rows[0].length;
  return {
    rows: [...rows],
    width,
    height: rows.length,
    start: flat.indexOf('S'),
    goal: flat.indexOf('G'),
    at(index) { return rows[Math.floor(index / width)][index % width]; },
  };
}

function neighbors(maze, index) {
  const row = Math.floor(index / maze.width);
  const col = index % maze.width;
  return DIRECTIONS.flatMap(([dr, dc]) => {
    const nr = row + dr;
    const nc = col + dc;
    if (nr < 0 || nr >= maze.height || nc < 0 || nc >= maze.width || maze.at(nr * maze.width + nc) === '#') return [];
    return [nr * maze.width + nc];
  });
}

function heuristic(maze, index) {
  return Math.abs(Math.floor(index / maze.width) - Math.floor(maze.goal / maze.width)) + Math.abs(index % maze.width - maze.goal % maze.width);
}

function edgeCost(maze, index, algorithm) {
  if (algorithm === 'bfs') return 1;
  return maze.at(index) === '~' ? 5 : 1;
}

export function createSearch(rows, algorithm = 'astar') {
  if (!['bfs', 'dijkstra', 'astar'].includes(algorithm)) throw new TypeError('Choose bfs, dijkstra, or astar.');
  const maze = parseMaze(rows);
  const queue = [{ index: maze.start, g: 0, order: 0 }];
  let head = 0;
  let order = 1;
  const best = new Map([[maze.start, 0]]);
  const previous = new Map();
  const expanded = new Set();
  const path = [];
  let current = null;
  let done = false;
  let reachable = false;

  function priority(node) {
    return node.g + (algorithm === 'astar' ? heuristic(maze, node.index) : 0);
  }

  function reconstruct() {
    let cursor = maze.goal;
    while (cursor !== undefined) {
      path.push(cursor);
      if (cursor === maze.start) break;
      cursor = previous.get(cursor);
    }
    if (path.at(-1) !== maze.start) path.length = 0;
    else path.reverse();
  }

  function snapshot() {
    const open = algorithm === 'bfs' ? queue.slice(head).map(item => item.index) : queue.map(item => item.index);
    return {
      expanded: [...expanded], open: [...new Set(open)], current,
      path: [...path], done, reachable,
      cost: reachable ? best.get(maze.goal) : null,
      expansionCount: expanded.size,
      frontierCount: new Set(open).size,
      algorithm,
    };
  }

  function step() {
    if (done) return snapshot();
    let node;
    if (algorithm === 'bfs') {
      node = queue[head++];
    } else {
      queue.sort((a, b) => priority(a) - priority(b) || a.order - b.order);
      node = queue.shift();
      while (node && node.g !== best.get(node.index)) node = queue.shift();
    }
    if (!node) {
      done = true;
      return snapshot();
    }
    current = node.index;
    if (current === maze.goal) {
      reachable = true;
      reconstruct();
      done = true;
      return snapshot();
    }
    expanded.add(current);
    for (const next of neighbors(maze, current)) {
      if (expanded.has(next)) continue;
      const candidate = node.g + edgeCost(maze, next, algorithm);
      if (candidate < (best.get(next) ?? Infinity)) {
        best.set(next, candidate);
        previous.set(next, current);
        queue.push({ index: next, g: candidate, order: order++ });
      }
    }
    return snapshot();
  }

  return { maze, step, snapshot };
}

export function runSearch(rows, algorithm = 'astar') {
  const search = createSearch(rows, algorithm);
  const frames = [search.snapshot()];
  while (!frames.at(-1).done) frames.push(search.step());
  return frames;
}
