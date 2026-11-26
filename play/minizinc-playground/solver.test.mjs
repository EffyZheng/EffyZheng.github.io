import test from 'node:test';
import assert from 'node:assert/strict';
import { parseModel, solveModel } from './solver.mjs';

const sumModel = `var sun in 1..4;
var moon in 1..4;
constraint sun + moon = 5;
constraint sun != moon;
solve satisfy;`;

test('parses finite integer declarations and linear expressions', () => {
  const model = parseModel(sumModel);
  assert.deepEqual([...model.variables.get('sun')], [1, 2, 3, 4]);
  assert.equal(model.constraints.length, 2);
});

test('backtracking solves the model and returns only satisfying assignments', () => {
  const result = solveModel(sumModel);
  assert.deepEqual(result.solutions, [{ sun: 1, moon: 4 }, { sun: 2, moon: 3 }, { sun: 3, moon: 2 }, { sun: 4, moon: 1 }]);
  assert.ok(result.nodes > 0);
  assert.ok(result.pruned > 0);
  assert.equal(result.limited, false);
});

test('prunes partial assignments using interval feasibility for inequalities', () => {
  const result = solveModel('var x in 1..5;\nvar y in 1..5;\nconstraint x + y >= 9;\nsolve satisfy;');
  assert.deepEqual(result.solutions.map(({ x, y }) => [x, y]), [[4, 5], [5, 4], [5, 5]]);
});

test('handles signed integer terms and subtraction in the linear grammar', () => {
  const result = solveModel('var x in -1..1;\nconstraint x - 1 = -2;\nsolve satisfy;');
  assert.deepEqual(result.solutions, [{ x: -1 }]);
});

test('returns no solutions for a valid unsatisfiable model', () => {
  const result = solveModel('var x in 1..2;\nconstraint x > 5;\nsolve satisfy;');
  assert.deepEqual(result.solutions, []);
  assert.equal(result.limited, false);
});

test('rejects unsupported syntax, undeclared names, invalid domains and missing solve', () => {
  assert.throws(() => parseModel('var x in 5..1;\nsolve satisfy;'), /lower bound/);
  assert.throws(() => parseModel('var x in 1..2;\nconstraint x = y;\nsolve satisfy;'), /not declared/);
  assert.throws(() => parseModel('var x in 1..2;\nsolve satisfy;\nconstraint x = 1;'), /final statement/);
  assert.throws(() => parseModel('var x in 1..2;\nconstraint x * 2 = 2;\nsolve satisfy;'), /invalid expression|supported syntax/);
  assert.throws(() => parseModel('var x in 1..2;'), /solve satisfy/);
});

test('enforces node and solution caps without reporting an exhaustive search', () => {
  const nodeLimited = solveModel(sumModel, { maxNodes: 2, maxSolutions: 50 });
  const solutionLimited = solveModel('var x in 1..4;\nsolve satisfy;', { maxNodes: 100, maxSolutions: 2 });
  assert.equal(nodeLimited.limited, true);
  assert.equal(nodeLimited.trace.at(-1).kind, 'limit');
  assert.equal(nodeLimited.trace.at(-1).reason, 'nodes');
  assert.equal(solutionLimited.solutions.length, 2);
  assert.equal(solutionLimited.limited, true);
  assert.equal(solutionLimited.trace.at(-1).kind, 'limit');
  assert.equal(solutionLimited.trace.at(-1).reason, 'solutions');
});

test('records the real bounded search path with assignment snapshots and prune evidence', () => {
  const result = solveModel('var x in 1..3;\nconstraint x = 2;\nsolve satisfy;');
  assert.deepEqual(result.solutions, [{ x: 2 }]);
  assert.ok(result.trace.length > 0);
  assert.equal(result.traceTruncated, false);
  assert.equal(result.trace[0].kind, 'visit');
  assert.deepEqual(result.trace[0].assignment, {});
  const prune = result.trace.find(event => event.kind === 'prune');
  assert.ok(prune);
  assert.equal(prune.line, 2);
  assert.deepEqual(prune.interval, [-1, -1]);
  const solution = result.trace.find(event => event.kind === 'solution');
  assert.deepEqual(solution.assignment, { x: 2 });
  assert.deepEqual(result.trace[0].assignment, {});
});

test('caps trace storage independently without changing solver outcomes', () => {
  const complete = solveModel(sumModel, { traceLimit: 500 });
  const capped = solveModel(sumModel, { traceLimit: 3 });
  assert.deepEqual(capped.solutions, complete.solutions);
  assert.equal(capped.nodes, complete.nodes);
  assert.equal(capped.pruned, complete.pruned);
  assert.equal(capped.limited, complete.limited);
  assert.equal(capped.trace.length, 3);
  assert.equal(capped.traceTruncated, true);
});

test('rejects invalid trace limits', () => {
  assert.throws(() => solveModel(sumModel, { traceLimit: 0 }), /Trace limit/);
  assert.throws(() => solveModel(sumModel, { traceLimit: 2001 }), /Trace limit/);
});

test('rejects oversized models and unsafe integer arithmetic', () => {
  assert.throws(() => parseModel(' '.repeat(20001)), /limited to 20000 characters/);
  assert.throws(() => parseModel('var x in 9007199254740992..9007199254740992;\nsolve satisfy;'), /safe integer range/);
  assert.throws(() => solveModel('var x in 1..2;\nconstraint x + 9007199254740991 = 0;\nsolve satisfy;'), /safe integer range/);
});
