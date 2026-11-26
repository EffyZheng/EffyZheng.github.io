import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrie, groupSignatures, linearProbe, processOrder, searchTrie, tokenize } from './structures.mjs';

test('tokenizer normalizes delimited input and enforces input bounds', () => {
  assert.deepEqual(tokenize('Moon, moss\nMOLE'), ['moon', 'moss', 'mole']);
  assert.throws(() => tokenize('bad!token'), /letters, numbers/);
  assert.throws(() => tokenize(Array(102).fill('a').join(' ')), /at most 100/);
});

test('Trie returns deterministic prefix matches and handles absent prefixes', () => {
  const trie = buildTrie(['moon', 'moss', 'mole', 'mint']);
  assert.deepEqual(searchTrie(trie, 'mo'), ['mole', 'moon', 'moss']);
  assert.deepEqual(searchTrie(trie, 'z'), []);
  assert.deepEqual(searchTrie(trie, ''), ['mint', 'mole', 'moon', 'moss']);
});

test('linear probing resolves collisions and wraps around the table', () => {
  const result = linearProbe(['moon', 'moss', 'mole', 'mint'], 7);
  assert.equal(result.records.find(record => record.word === 'mole').probes, 1);
  assert.equal(new Set(result.slots.filter(Boolean)).size, 4);
  assert.ok(result.collisions >= 1);
  assert.throws(() => linearProbe(['a'], 2), /3 to 31/);
  assert.throws(() => linearProbe(['a', 'b', 'c', 'd'], 3), /Table is full/);
});

test('queue and stack process the same sequence in different orders', () => {
  assert.deepEqual(processOrder(['a', 'b', 'c'], 'fifo'), ['a', 'b', 'c']);
  assert.deepEqual(processOrder(['a', 'b', 'c'], 'lifo'), ['c', 'b', 'a']);
  assert.throws(() => processOrder([], 'random'), /fifo or lifo/);
  assert.deepEqual(tokenize('A, B, C', 100, { preserveCase: true }), ['A', 'B', 'C']);
});

test('signature grouping groups anagrams and omits singleton words', () => {
  assert.deepEqual(groupSignatures(['stare', 'tears', 'rates', 'stone']), [['stare', 'tears', 'rates']]);
});
