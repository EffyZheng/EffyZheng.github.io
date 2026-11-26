import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeReview, MAX_REVIEW_LENGTH } from './scorer.mjs';

test('a specific ordinary review has no matching surface cues', () => {
  const result = analyzeReview('The broth was rich and the room was quiet. We arrived at seven, shared two bowls, and waited about fifteen minutes for tea.');
  assert.equal(result.score, 0);
  assert.equal(result.interpretation, 'few');
  assert.deepEqual(result.cues, []);
});

test('promotional phrases and urgency produce named, inspectable cues', () => {
  const result = analyzeReview('Best ever! You must try this. Act now — limited time.');
  assert.equal(result.score, 54);
  assert.deepEqual(result.cues.map(cue => cue.id), ['promotional', 'urgency']);
  assert.deepEqual(result.cues[0].detail, ['best ever', 'must try']);
});

test('repeated punctuation and uppercase tokens are counted with caps', () => {
  const result = analyzeReview('WOW AMAZING!!!! REALLY?? GREAT!!!');
  assert.equal(result.score, 32);
  assert.equal(result.cues.find(cue => cue.id === 'punctuation').points, 12);
  assert.equal(result.cues.find(cue => cue.id === 'capitalization').points, 12);
});

test('triply repeated content terms are identified while common words are ignored', () => {
  const result = analyzeReview('The noodles were fresh. Noodles tasted fresh; noodles arrived fresh.');
  assert.deepEqual(result.cues.find(cue => cue.id === 'repetition').detail, ['noodles ×3', 'fresh ×3']);
});

test('short text gets a low-context cue but not a fraud judgment', () => {
  const result = analyzeReview('Nice meal.');
  assert.equal(result.score, 8);
  assert.equal(result.interpretation, 'some');
  assert.equal(result.cues[0].id, 'low-context');
});

test('score remains bounded and input length is validated', () => {
  const result = analyzeReview(`${'BEST EVER!! ACT NOW!!! '.repeat(80)}x`);
  assert.equal(result.score, 72);
  assert.ok(result.score <= 100);
  assert.throws(() => analyzeReview('x'.repeat(MAX_REVIEW_LENGTH + 1)), RangeError);
  assert.throws(() => analyzeReview(null), TypeError);
});

test('synthetic example differences are computed from their actual text', () => {
  assert.notEqual(analyzeReview('Quiet room, warm bread, helpful staff.').score, analyzeReview('MUST TRY!! BEST EVER!!').score);
});
