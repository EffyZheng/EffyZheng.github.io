import test from 'node:test';
import assert from 'node:assert/strict';
import { availableMaps, createGame, followPath, furthestReachablePellet, mapRows, movePlayer, parseMap, searchToPellet, trainQLearning, valueIteration } from '../play/pacman-arcade/engine.mjs';

test('authored maps are rectangular, parseable and expose start, ghosts and food', () => {
  for (const id of availableMaps()) { const maze = parseMap(mapRows(id)); assert.ok(maze.ghostStarts.length); assert.ok(maze.pellets.length); }
});

test('player movement collects food and wall collisions preserve position', () => {
  let game = createGame({ map: 'garden', ghostMode: 'patrol' });
  const start = game.player;
  const blocked = movePlayer(game, 'up');
  assert.equal(blocked.player, start);
  game = movePlayer(game, 'right');
  assert.equal(game.player, start + 1);
  assert.equal(game.score, 10);
  assert.equal(game.pellets.size, parseMap(mapRows('garden')).pellets.length - 1);
});

test('contact with a ghost costs one life and returns the player to spawn', () => {
  let game = createGame({ ghostMode: 'chase' });
  const ghost = game.ghosts[0];
  game = { ...game, player: ghost.index + game.maze.width };
  game = movePlayer(game, 'up');
  assert.equal(game.lives, 2);
  assert.equal(game.player, game.maze.playerStart);
  assert.equal(game.lastEvent, 'caught');
});

test('power pellet starts a temporary safe period and an overlapping ghost is eaten', () => {
  const rows = ['#######', '#P.oG.#', '#######'];
  let game = createGame({ rows, ghostMode: 'chase', seed: 7 });
  game = movePlayer(game, 'right'); // Eat the ordinary pellet; ghost advances toward the power pellet.
  game = movePlayer(game, 'right'); // The power pellet is collected while the ghost occupies it.
  assert.ok(game.score >= 260);
  assert.equal(game.lastEvent, 'ghost-eaten');
  assert.equal(game.lives, 3);
});

test('all five search algorithms return legal paths to reachable food', () => {
  const game = createGame({ ghostMode: 'patrol' });
  for (const algorithm of ['dfs', 'bfs', 'ucs', 'greedy', 'astar']) {
    const result = searchToPellet(game, algorithm);
    assert.ok(result.path.length > 1, algorithm);
    assert.equal(result.path[0], game.player);
    assert.ok(game.pellets.has(result.target));
    for (let i = 1; i < result.path.length; i += 1) assert.equal(Math.abs(result.path[i] - result.path[i - 1]) === 1 || Math.abs(result.path[i] - result.path[i - 1]) === game.maze.width, true);
  }
});

test('path following executes real moves and rejects invalid paths', () => {
  const game = createGame({ ghostMode: 'patrol', seed: 12 });
  const path = searchToPellet(game, 'bfs').path;
  const result = followPath(game, path);
  assert.ok(result.score >= 10);
  assert.ok(result.moves > 0);
  assert.throws(() => followPath(game, [game.player, game.player + 2]), /path/i);
});

test('invalid directions, maps and algorithms fail explicitly', () => {
  assert.throws(() => parseMap(['P..', 'G']), /rectangle/i);
  assert.throws(() => createGame({ ghostMode: 'random' }), /Ghost mode/i);
  assert.throws(() => movePlayer(createGame(), 'teleport'), /Direction/i);
  assert.throws(() => searchToPellet(createGame(), 'q-learning'), /Choose/i);
});

test('value iteration converges on a tiny navigation MDP and yields a goal-reaching policy', () => {
  const maze = parseMap(['#######', '#P...G#', '#######']);
  const result = valueIteration(maze, maze.playerStart, maze.ghostStarts[0]);
  assert.equal(result.converged, true);
  assert.ok(result.iterations > 1);
  assert.equal(result.policy.get(maze.playerStart), 'right');
  assert.ok(result.values.get(maze.playerStart) < result.values.get(maze.playerStart + 1));
});

test('the learning MDP assigns a larger step cost to orchard terrain', () => {
  const plain = parseMap(['########', '#P....G#', '########']);
  const costly = parseMap(['########', '#P~...G#', '########']);
  const plainValue = valueIteration(plain, plain.playerStart, plain.ghostStarts[0]).values.get(plain.playerStart);
  const costlyValue = valueIteration(costly, costly.playerStart, costly.ghostStarts[0]).values.get(costly.playerStart);
  assert.ok(costlyValue < plainValue);
});

test('learning task selects the farthest reachable remaining pellet instead of a one-step target', () => {
  const game = createGame({ ghostMode: 'patrol' });
  const target = furthestReachablePellet(game);
  const path = searchToPellet(game, 'bfs').path;
  assert.notEqual(target, null);
  assert.ok(target !== path.at(-1));
  assert.ok(Math.abs(target - game.player) > 1);
});

test('Q-learning trains reproducibly and evaluates a real policy', () => {
  const maze = parseMap(['#######', '#P...G#', '#######']);
  const options = { episodes: 1200, seed: 17, epsilon: 0.35 };
  const first = trainQLearning(maze, maze.playerStart, maze.ghostStarts[0], options);
  const second = trainQLearning(maze, maze.playerStart, maze.ghostStarts[0], options);
  assert.equal(first.episodeReturns.length, 1200);
  assert.deepEqual(first.episodeReturns, second.episodeReturns);
  assert.equal(first.evaluation.reached, true);
  assert.ok(first.successRate > 0.5);
  assert.ok(first.q.size > 0);
});

test('learning rejects unreachable goals and invalid training settings', () => {
  const disconnected = parseMap(['#########', '#P..#..G#', '#########']);
  assert.throws(() => valueIteration(disconnected, disconnected.playerStart, disconnected.ghostStarts[0]), /not reachable/i);
  const maze = parseMap(['#######', '#P...G#', '#######']);
  assert.throws(() => trainQLearning(maze, maze.playerStart, maze.ghostStarts[0], { episodes: 0 }), /settings/i);
  assert.throws(() => valueIteration(maze, maze.playerStart, maze.ghostStarts[0], { gamma: 1 }), /settings/i);
});
