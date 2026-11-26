import test from 'node:test';
import assert from 'node:assert/strict';
import { infer, jointProbability } from './model.mjs';

const close = (actual, expected, tolerance = 1e-12) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);

test('joint factorization follows the rain -> sprinkler and wet-grass dependencies', () => {
  close(jointProbability({ rain: true, sprinkler: true, wet: true }), 0.2 * 0.01 * 0.99);
  close(jointProbability({ rain: false, sprinkler: false, wet: true }), 0.8 * 0.6 * 0.01);
});

test('unconditioned queries return each node marginal', () => {
  close(infer('rain', {}).probability, 0.2);
  close(infer('sprinkler', {}).probability, 0.322);
  close(infer('wet', {}).probability, 0.45318);
});

test('observing wet grass raises the rain posterior', () => {
  const result = infer('rain', { wet: true });
  close(result.probability, 0.16038 / 0.45318);
  assert.ok(result.probability > 0.2);
});

test('observing dry grass lowers the rain posterior', () => {
  const result = infer('rain', { wet: false });
  close(result.probability, (0.2 - 0.16038) / (1 - 0.45318));
  assert.ok(result.probability < 0.2);
});

test('evidence may fix the query itself to a certainty', () => {
  const result = infer('wet', { wet: true });
  assert.equal(result.probability, 1);
});

test('invalid variables or evidence are rejected', () => {
  assert.throws(() => infer('unknown', {}), /query/i);
  assert.throws(() => infer('rain', { unknown: true }), /evidence/i);
  assert.throws(() => infer('rain', { sprinkler: 'yes' }), /boolean/i);
});
