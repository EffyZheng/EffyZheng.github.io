import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation, parseWorld } from './simulation.mjs';

const world = ['M..~', '.#L.', '...C'];

test('parses rectangular maps and rejects malformed worlds', () => {
  assert.deepEqual([parseWorld(world).height, parseWorld(world).width], [3, 4]);
  assert.throws(() => parseWorld(['...', '..']), /rectangle/);
  assert.throws(() => parseWorld(['..X']), /unknown terrain/);
});

test('wraparound movement crosses horizontal and vertical map edges', () => {
  const sim = createSimulation(world, { row: 0, col: 0 });
  assert.deepEqual(sim.move('west').position, { row: 0, col: 3 });
  assert.deepEqual(sim.move('north').position, { row: 2, col: 3 });
});

test('terrain costs affect energy while moves and route remain explicit', () => {
  const sim = createSimulation(world, { row: 0, col: 0 });
  sim.move('east');
  const rough = sim.move('east');
  assert.equal(rough.energy, 2);
  assert.equal(sim.move('east').energy, 5);
  assert.equal(sim.snapshot().moves, 3);
  assert.equal(sim.snapshot().route.length, 4);
});

test('features are discovered on entry and repeated visits do not inflate the count', () => {
  const sim = createSimulation(world, { row: 0, col: 1 });
  sim.move('west');
  assert.equal(sim.snapshot().discovered.length, 1);
  sim.move('east');
  sim.move('west');
  assert.equal(sim.snapshot().discovered.length, 1);
  assert.ok(sim.snapshot().visited.includes('0,0'));
});

test('water blocks movement without changing location, route, moves, or energy', () => {
  const sim = createSimulation(world, { row: 0, col: 1 });
  const before = sim.snapshot();
  const after = sim.move('south');
  assert.deepEqual(after.position, before.position);
  assert.deepEqual(after.route, before.route);
  assert.equal(after.moves, 0);
  assert.equal(after.energy, 0);
  assert.equal(after.blocked, 1);
});

test('reset restores the initial state and invalid starts/directions are rejected', () => {
  const sim = createSimulation(world, { row: 0, col: 0 });
  sim.move('east');
  assert.equal(sim.reset().moves, 0);
  assert.deepEqual(sim.snapshot().position, { row: 0, col: 0 });
  assert.throws(() => createSimulation(world, { row: 1, col: 1 }), /traversable/);
  assert.throws(() => sim.move('up'), /Direction/);
});
