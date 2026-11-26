import test from 'node:test';
import assert from 'node:assert/strict';
import { createReviewState, rateReview, reviewSession, VOCABULARY } from './scheduler.mjs';

test('first successful recall schedules one day, then six days', () => {
  const first = rateReview(createReviewState(VOCABULARY[0]), 4);
  assert.equal(first.intervalDays, 1);
  assert.equal(first.repetitions, 1);
  const second = rateReview(first, 4);
  assert.equal(second.intervalDays, 6);
  assert.equal(second.repetitions, 2);
});

test('later intervals use the previous interval and ease factor', () => {
  let card = createReviewState(VOCABULARY[0]);
  card = rateReview(card, 5);
  card = rateReview(card, 5);
  card = rateReview(card, 5);
  assert.equal(card.intervalDays, 16);
  assert.equal(card.repetitions, 3);
});

test('low recall resets repetitions and schedules a short retry', () => {
  let card = createReviewState(VOCABULARY[0]);
  card = rateReview(rateReview(card, 5), 1);
  assert.equal(card.repetitions, 0);
  assert.equal(card.intervalDays, 1);
  assert.equal(card.easeFactor, 2.06);
});

test('ease factor has a 1.3 floor', () => {
  let card = createReviewState(VOCABULARY[0]);
  for (let i = 0; i < 20; i += 1) card = rateReview(card, 0);
  assert.equal(card.easeFactor, 1.3);
});

test('ratings outside the SM-2 quality range are rejected', () => {
  assert.throws(() => rateReview(createReviewState(VOCABULARY[0]), 6), /0 to 5/);
  assert.throws(() => rateReview(createReviewState(VOCABULARY[0]), 2.5), /integer/);
});

test('session processing returns a scheduled state per card', () => {
  const result = reviewSession(VOCABULARY.slice(0, 3), [1, 4, 5]);
  assert.equal(result.length, 3);
  assert.deepEqual(result.map(card => card.intervalDays), [1, 1, 1]);
  assert.throws(() => reviewSession(VOCABULARY.slice(0, 2), [4]), /one rating/);
});
