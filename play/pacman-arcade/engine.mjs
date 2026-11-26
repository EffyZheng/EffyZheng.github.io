export const DIRECTIONS = Object.freeze([
  Object.freeze({ name: 'up', dr: -1, dc: 0 }),
  Object.freeze({ name: 'right', dr: 0, dc: 1 }),
  Object.freeze({ name: 'down', dr: 1, dc: 0 }),
  Object.freeze({ name: 'left', dr: 0, dc: -1 }),
]);
const ALGOS = new Set(['dfs', 'bfs', 'ucs', 'greedy', 'astar']);
const MAPS = Object.freeze({
  garden: Object.freeze([
    '###############',
    '#P....#.......#',
    '#.##..#.###...#',
    '#.....#...#...#',
    '###.###...#...#',
    '#...G.....#...#',
    '#.####.##.#...#',
    '#.............#',
    '#.###.###.##..#',
    '#.....#......G#',
    '###############',
  ]),
  orchard: Object.freeze([
    '#################',
    '#P....#....~....#',
    '#.##..#..##~##..#',
    '#.....#.....~...#',
    '###.#####.#.###.#',
    '#...G.....#.....#',
    '#.###.###.#.##..#',
    '#.....#...#.....#',
    '#.##..#.###.##..#',
    '#....o#......G..#',
    '#################',
  ]),
});

export function availableMaps() { return Object.keys(MAPS); }
export function mapRows(id = 'garden') {
  if (!MAPS[id]) throw new RangeError('Unknown maze.');
  return [...MAPS[id]];
}

export function parseMap(rows) {
  if (!Array.isArray(rows) || !rows.length || !rows.every(row => typeof row === 'string' && row.length === rows[0].length)) throw new TypeError('Maze must be a non-empty rectangle.');
  const flat = rows.join('');
  const players = [...flat.matchAll(/P/g)].map(m => m.index);
  const ghostStarts = [...flat.matchAll(/G/g)].map(m => m.index);
  if (players.length !== 1 || ghostStarts.length < 1 || /[^#P G.o~]/.test(flat)) throw new TypeError('Maze needs one P, at least one G, and only supported tiles.');
  return {
    rows: [...rows], width: rows[0].length, height: rows.length, playerStart: players[0], ghostStarts,
    pellets: [...flat].flatMap((tile, i) => tile === '.' || tile === 'o' ? [i] : []),
    at(index) { return rows[Math.floor(index / rows[0].length)]?.[index % rows[0].length] ?? '#'; },
  };
}

export function createGame({ map = 'garden', rows, ghostMode = 'chase', seed = 1 } = {}) {
  if (!['chase', 'patrol'].includes(ghostMode)) throw new RangeError('Ghost mode must be chase or patrol.');
  if (!Number.isInteger(seed)) throw new TypeError('Seed must be an integer.');
  const maze = parseMap(rows ?? mapRows(map));
  return {
    mapId: map, maze, ghostMode, seed: seed >>> 0 || 0x9e3779b9,
    player: maze.playerStart, facing: 'left', ghosts: maze.ghostStarts.map((index, id) => ({ id, index, start: index, previous: null })),
    pellets: new Set(maze.pellets), score: 0, lives: 3, moves: 0, eaten: 0, powerTurns: 0,
    status: 'ready', message: 'Choose a direction to begin.', lastEvent: 'ready',
  };
}

function neighbors(maze, index) {
  const r = Math.floor(index / maze.width), c = index % maze.width;
  return DIRECTIONS.flatMap(d => {
    const nr = r + d.dr, nc = c + d.dc;
    if (nr < 0 || nr >= maze.height || nc < 0 || nc >= maze.width) return [];
    const next = nr * maze.width + nc;
    return maze.at(next) === '#' ? [] : [{ index: next, direction: d.name, cost: maze.at(next) === '~' ? 4 : 1 }];
  });
}
function random(state) {
  let x = state.seed >>> 0; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  state.seed = x >>> 0 || 0x9e3779b9; return state.seed / 0x100000000;
}

export function movePlayer(state, direction) {
  const d = DIRECTIONS.find(item => item.name === direction);
  if (!d) throw new RangeError('Direction must be up, right, down, or left.');
  if (['won', 'game-over'].includes(state.status)) return state;
  const row = Math.floor(state.player / state.maze.width), col = state.player % state.maze.width;
  const nr = row + d.dr, nc = col + d.dc;
  if (nr < 0 || nr >= state.maze.height || nc < 0 || nc >= state.maze.width) return { ...state, facing: direction, message: 'A wall blocks the way.', lastEvent: 'blocked' };
  const next = nr * state.maze.width + nc;
  if (state.maze.at(next) === '#') return { ...state, facing: direction, message: 'A wall blocks the way.', lastEvent: 'blocked' };
  let nextState = { ...state, player: next, facing: direction, moves: state.moves + 1, status: 'playing', ghosts: state.ghosts.map(g => ({ ...g })), pellets: new Set(state.pellets), lastEvent: 'move' };
  const tile = state.maze.at(next);
  if (nextState.pellets.delete(next)) {
    const points = tile === 'o' ? 50 : 10;
    nextState.score += points; nextState.eaten += 1;
    if (tile === 'o') { nextState.powerTurns = 8; nextState.lastEvent = 'power'; nextState.message = `Power pellet · +${points}`; }
    else { nextState.lastEvent = 'pellet'; nextState.message = `Pellet · +${points}`; }
  }
  if (nextState.pellets.size === 0) return { ...nextState, status: 'won', lastEvent: 'won', message: 'All pellets cleared. You win.' };
  const occupiedGhosts = nextState.ghosts.filter(ghost => ghost.index === nextState.player);
  if (occupiedGhosts.length) return resolveGhostContact(nextState, occupiedGhosts);
  nextState = moveGhosts(nextState, state.player);
  nextState.powerTurns = Math.max(0, nextState.powerTurns - 1);
  return nextState;
}

function distanceMap(maze, start) {
  const dist = new Map([[start, 0]]), q = [start];
  for (let h = 0; h < q.length; h += 1) for (const n of neighbors(maze, q[h])) if (!dist.has(n.index)) { dist.set(n.index, dist.get(q[h]) + 1); q.push(n.index); }
  return dist;
}
export function furthestReachablePellet(state) {
  const distances = distanceMap(state.maze, state.player);
  return [...state.pellets].filter(cell => distances.has(cell)).sort((a, b) => distances.get(b) - distances.get(a) || a - b)[0] ?? null;
}
function resolveGhostContact(state, caught) {
  const ids = new Set(caught.map(g => g.id));
  if (state.powerTurns > 0) return { ...state, ghosts: state.ghosts.map(g => ids.has(g.id) ? { ...g, index: g.start, previous: null } : g), score: state.score + 200 * caught.length, lastEvent: 'ghost-eaten', message: `Ghost caught · +${200 * caught.length}` };
  const lives = state.lives - 1;
  if (lives <= 0) return { ...state, ghosts: state.ghosts, lives: 0, status: 'game-over', lastEvent: 'game-over', message: 'Caught by a ghost. Game over.' };
  return { ...state, ghosts: state.ghosts.map(g => ({ ...g, index: g.start, previous: null })), player: state.maze.playerStart, lives, lastEvent: 'caught', message: `Caught · ${lives} ${lives === 1 ? 'life' : 'lives'} left.` };
}

function moveGhosts(state, previousPlayer) {
  let ghosts = state.ghosts.map(ghost => {
    const options = neighbors(state.maze, ghost.index);
    if (!options.length) return ghost;
    const dist = distanceMap(state.maze, state.player);
    let candidates = options.filter(o => o.index !== ghost.previous && options.length > 1);
    if (!candidates.length) candidates = options;
    if (state.ghostMode === 'patrol') return { ...ghost, previous: ghost.index, index: candidates[Math.floor(random(state) * candidates.length)].index };
    const sort = state.powerTurns > 0 ? (a, b) => (dist.get(b.index) ?? Infinity) - (dist.get(a.index) ?? Infinity) : (a, b) => (dist.get(a.index) ?? Infinity) - (dist.get(b.index) ?? Infinity);
    candidates.sort(sort);
    return { ...ghost, previous: ghost.index, index: candidates[0].index };
  });
  const caught = ghosts.filter(g => g.index === state.player || (g.previous === state.player && g.index === previousPlayer));
  if (caught.length) return resolveGhostContact({ ...state, ghosts }, caught);
  return { ...state, ghosts, lastEvent: state.lastEvent };
}

export function searchToPellet(state, algorithm = 'astar') {
  if (!ALGOS.has(algorithm)) throw new RangeError('Choose dfs, bfs, ucs, greedy, or astar.');
  const maze = state.maze, start = state.player, goals = state.pellets;
  const open = [{ index: start, g: 0, order: 0 }], gScore = new Map([[start, 0]]), parent = new Map(), seen = new Set([start]), expanded = [], trace = [];
  let order = 1, target = null;
  const h = index => Math.min(...[...goals].map(goal => Math.abs(Math.floor(index / maze.width) - Math.floor(goal / maze.width)) + Math.abs(index % maze.width - goal % maze.width)));
  const priority = node => algorithm === 'greedy' ? h(node.index) : node.g + (algorithm === 'astar' ? h(node.index) : 0);
  while (open.length) {
    let node;
    if (algorithm === 'dfs') node = open.pop();
    else if (algorithm === 'bfs') node = open.shift();
    else { open.sort((a, b) => priority(a) - priority(b) || a.order - b.order); node = open.shift(); }
    if (!node) break;
    if (gScore.get(node.index) !== node.g) continue;
    expanded.push(node.index);
    if (goals.has(node.index)) { target = node.index; trace.push({ current: node.index, expanded: [...expanded], frontier: open.map(n => n.index) }); break; }
    for (const next of neighbors(maze, node.index)) {
      if (algorithm === 'dfs' || algorithm === 'bfs') {
        if (seen.has(next.index)) continue;
        seen.add(next.index); parent.set(next.index, node.index); gScore.set(next.index, node.g + (algorithm === 'bfs' ? 1 : next.cost));
        open.push({ index: next.index, g: gScore.get(next.index), order: order++ });
      } else {
        const candidate = node.g + next.cost;
        if (candidate >= (gScore.get(next.index) ?? Infinity)) continue;
        gScore.set(next.index, candidate); parent.set(next.index, node.index); open.push({ index: next.index, g: candidate, order: order++ });
      }
    }
    trace.push({ current: node.index, expanded: [...expanded], frontier: open.map(n => n.index) });
  }
  const path = [];
  if (target !== null) { let cursor = target; path.push(cursor); while (cursor !== start && parent.has(cursor)) { cursor = parent.get(cursor); path.push(cursor); } path.reverse(); }
  return { algorithm, start, target, path, cost: target === null ? null : gScore.get(target), expanded, frontier: open.map(n => n.index), trace };
}

function transition(maze, index, direction, goal) {
  const step = DIRECTIONS.find(item => item.name === direction);
  const row = Math.floor(index / maze.width), col = index % maze.width;
  const nextRow = row + step.dr, nextCol = col + step.dc;
  if (nextRow < 0 || nextRow >= maze.height || nextCol < 0 || nextCol >= maze.width) return { next: index, reward: -3, terminal: false };
  const next = nextRow * maze.width + nextCol;
  if (maze.at(next) === '#') return { next: index, reward: -3, terminal: false };
  if (next === goal) return { next, reward: 25, terminal: true };
  return { next, reward: maze.at(next) === '~' ? -4 : -1, terminal: false };
}

function navigationTask(maze, start, goal) {
  if (!Number.isInteger(start) || !Number.isInteger(goal) || maze.at(start) === '#' || maze.at(goal) === '#') throw new RangeError('Navigation start and goal must be walkable cells.');
  if (start === goal) throw new RangeError('Navigation start and goal must be different.');
  const reachable = distanceMap(maze, start);
  if (!reachable.has(goal)) throw new RangeError('Navigation goal is not reachable from the start.');
  return [...reachable.keys()];
}

function qValue(q, state, action) { return q.get(state)?.[DIRECTIONS.findIndex(item => item.name === action)] ?? 0; }
function bestAction(q, state) {
  let best = DIRECTIONS[0].name, value = qValue(q, state, best);
  for (const direction of DIRECTIONS.slice(1)) {
    const candidate = qValue(q, state, direction.name);
    if (candidate > value) { best = direction.name; value = candidate; }
  }
  return { action: best, value };
}

/** Exact value iteration over a deterministic, single-agent maze navigation MDP. */
export function valueIteration(maze, start, goal, { gamma = 0.9, tolerance = 0.001, maxIterations = 500 } = {}) {
  const cells = navigationTask(maze, start, goal);
  if (!(gamma > 0 && gamma < 1) || !(tolerance > 0) || !Number.isInteger(maxIterations) || maxIterations < 1) throw new RangeError('Invalid value-iteration settings.');
  const values = new Map(cells.map(cell => [cell, 0]));
  const snapshots = [];
  let iterations = 0, converged = false;
  for (; iterations < maxIterations; iterations += 1) {
    let delta = 0;
    const nextValues = new Map(values);
    for (const cell of cells) {
      if (cell === goal) { nextValues.set(cell, 0); continue; }
      const candidates = DIRECTIONS.map(direction => {
        const edge = transition(maze, cell, direction.name, goal);
        return edge.reward + (edge.terminal ? 0 : gamma * (values.get(edge.next) ?? 0));
      });
      const updated = Math.max(...candidates);
      nextValues.set(cell, updated);
      delta = Math.max(delta, Math.abs(updated - values.get(cell)));
    }
    values.clear();
    for (const [cell, value] of nextValues) values.set(cell, value);
    if (iterations < 3 || delta < tolerance || (iterations + 1) % 8 === 0) snapshots.push({ iteration: iterations + 1, values: Object.fromEntries(values) });
    if (delta < tolerance) { iterations += 1; converged = true; break; }
  }
  const policy = new Map(cells.filter(cell => cell !== goal).map(cell => [cell, DIRECTIONS.map(direction => ({ direction: direction.name, edge: transition(maze, cell, direction.name, goal) })).sort((a, b) => (b.edge.reward + (b.edge.terminal ? 0 : gamma * values.get(b.edge.next))) - (a.edge.reward + (a.edge.terminal ? 0 : gamma * values.get(a.edge.next))))[0].direction]));
  return { algorithm: 'value-iteration', start, goal, values, policy, iterations, snapshots, gamma, converged };
}

/** Tabular epsilon-greedy Q-learning for the same deterministic navigation MDP. */
export function trainQLearning(maze, start, goal, { episodes = 300, alpha = 0.25, gamma = 0.9, epsilon = 0.25, seed = 1 } = {}) {
  const cells = navigationTask(maze, start, goal);
  if (!Number.isInteger(episodes) || episodes < 1 || episodes > 5000 || !(alpha > 0 && alpha <= 1) || !(gamma > 0 && gamma < 1) || !(epsilon >= 0 && epsilon <= 1) || !Number.isInteger(seed)) throw new RangeError('Invalid Q-learning settings.');
  const q = new Map(cells.map(cell => [cell, [0, 0, 0, 0]]));
  let rngState = seed >>> 0 || 0x9e3779b9;
  const randomValue = () => { rngState ^= rngState << 13; rngState ^= rngState >>> 17; rngState ^= rngState << 5; return (rngState >>> 0) / 0x100000000; };
  const episodeReturns = [], successes = [];
  const maxSteps = cells.length * 5;
  const starts = cells.filter(cell => cell !== goal);
  for (let episode = 0; episode < episodes; episode += 1) {
    let current = starts[Math.floor(randomValue() * starts.length)];
    let total = 0, reached = false;
    const exploreRate = Math.max(0.03, epsilon * (1 - episode / episodes));
    for (let step = 0; step < maxSteps; step += 1) {
      const actionIndex = randomValue() < exploreRate ? Math.floor(randomValue() * DIRECTIONS.length) : DIRECTIONS.findIndex(item => item.name === bestAction(q, current).action);
      const edge = transition(maze, current, DIRECTIONS[actionIndex].name, goal);
      const currentValues = q.get(current);
      const oldValue = currentValues[actionIndex];
      const target = edge.reward + (edge.terminal ? 0 : gamma * bestAction(q, edge.next).value);
      currentValues[actionIndex] = oldValue + alpha * (target - oldValue);
      total += edge.reward;
      current = edge.next;
      if (edge.terminal) { reached = true; break; }
    }
    episodeReturns.push(total); successes.push(reached ? 1 : 0);
  }
  const values = new Map(cells.map(cell => [cell, bestAction(q, cell).value]));
  values.set(goal, 0);
  const policy = new Map(cells.filter(cell => cell !== goal).map(cell => [cell, bestAction(q, cell).action]));
  const window = Math.min(25, successes.length);
  const successRate = successes.slice(-window).reduce((sum, value) => sum + value, 0) / window;
  const evaluation = evaluatePolicy(maze, start, goal, policy, cells.length * 4);
  return { algorithm: 'q-learning', start, goal, values, policy, q, episodes, episodeReturns, successes, successRate, evaluation, alpha, gamma, epsilon, seed };
}

function evaluatePolicy(maze, start, goal, policy, limit) {
  let current = start;
  const path = [current], seen = new Set([current]);
  for (let step = 0; step < limit && current !== goal; step += 1) {
    const direction = policy.get(current);
    if (!direction) break;
    const edge = transition(maze, current, direction, goal);
    if (edge.next === current || seen.has(edge.next)) break;
    current = edge.next; path.push(current); seen.add(current);
  }
  return { reached: current === goal, path, steps: path.length - 1 };
}

export function followPath(state, path) {
  if (!Array.isArray(path) || path[0] !== state.player) throw new TypeError('Path must begin at the current player position.');
  let current = state;
  for (let i = 1; i < path.length; i += 1) {
    const fromR = Math.floor(current.player / current.maze.width), fromC = current.player % current.maze.width;
    const toR = Math.floor(path[i] / current.maze.width), toC = path[i] % current.maze.width;
    const d = DIRECTIONS.find(x => fromR + x.dr === toR && fromC + x.dc === toC);
    if (!d || current.maze.at(path[i]) === '#') throw new TypeError('Path contains a non-adjacent or blocked step.');
    current = movePlayer(current, d.name);
    if (['won', 'game-over'].includes(current.status) || current.lastEvent === 'caught') break;
  }
  return current;
}
