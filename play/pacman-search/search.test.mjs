import test from 'node:test';
import assert from 'node:assert/strict';
import { createSearch, parseMaze, runSearch } from './search.mjs';

const open = ['S....', '.##..', '...#.', '.##.G'];
const weighted = ['S~..G', '.....', '#####'];
const blocked = ['S#G'];

test('parses a valid rectangular maze and rejects malformed maps', () => {
  assert.equal(parseMaze(open).width, 5);
  assert.throws(() => parseMaze(['S..', 'G']), /rectangular/);
  assert.throws(() => parseMaze(['S.GG']), /exactly one/);
});

test('BFS, Dijkstra and A* find the same shortest path on unit-cost terrain', () => {
  for (const algorithm of ['bfs', 'dijkstra', 'astar']) {
    const final = runSearch(open, algorithm).at(-1);
    assert.equal(final.reachable, true);
    assert.equal(final.cost, 7);
    assert.equal(final.path[0], 0);
    assert.equal(final.path.at(-1), 19);
  }
});

test('Dijkstra and A* avoid costly terrain while BFS minimizes number of steps', () => {
  const bfs = runSearch(weighted, 'bfs').at(-1);
  const dijkstra = runSearch(weighted, 'dijkstra').at(-1);
  const astar = runSearch(weighted, 'astar').at(-1);
  assert.equal(bfs.cost, 4);
  assert.equal(dijkstra.cost, 6);
  assert.equal(astar.cost, dijkstra.cost);
  assert.ok(bfs.path.includes(1), 'BFS takes the direct route through expensive terrain');
  assert.ok(!dijkstra.path.includes(1), 'weighted search chooses the longer low-cost route');
});

test('unreachable targets terminate with an empty path', () => {
  const result = runSearch(blocked, 'astar').at(-1);
  assert.equal(result.done, true);
  assert.equal(result.reachable, false);
  assert.deepEqual(result.path, []);
});

test('step execution is deterministic and each call advances no more than one expansion', () => {
  const a = createSearch(open, 'astar');
  const b = createSearch(open, 'astar');
  assert.deepEqual(a.step(), b.step());
  assert.deepEqual(a.step(), b.step());
  assert.equal(a.snapshot().expansionCount, 2);
});

test('rejects unsupported algorithms', () => {
  assert.throws(() => createSearch(open, 'greedy'), /Choose/);
});
