import test from "node:test";
import assert from "node:assert/strict";
import { ROUTE, canTakeAction, createGame, stepGame } from "./engine.mjs";

test("starts from a deterministic, playable state", () => {
  const a = createGame();
  const b = createGame();
  assert.deepEqual(a, b);
  assert.equal(a.position, 0);
  assert.equal(a.outcome, "playing");
});

test("forage grants only the current route cache once", () => {
  const first = stepGame(createGame(), "forage");
  assert.equal(first.food, 4);
  assert.equal(first.fuel, 2);
  assert.equal(first.searched[0], 0);
  assert.equal(stepGame(first, "forage"), first);
});

test("travel advances one location and consumes a provision and energy", () => {
  const next = stepGame(createGame(), "travel");
  assert.equal(next.position, 1);
  assert.equal(next.food, 1);
  assert.equal(next.energy, 52);
  assert.deepEqual(ROUTE.map(place => place.id), ["forest", "ridge", "creek", "pass", "shelter"]);
});

test("fire consumes one fuel and raises warmth before night cooling", () => {
  const next = stepGame(createGame(), "fire");
  assert.equal(next.fuel, 0);
  assert.equal(next.warmth, 94);
  assert.equal(canTakeAction(next, "fire"), false);
});

test("invalid or unavailable actions do not advance time", () => {
  const game = createGame();
  assert.equal(stepGame(game, "teleport"), game);
  const emptyFuel = { ...game, fuel: 0 };
  const atCabin = { ...game, position: 4 };
  assert.equal(stepGame(emptyFuel, "fire"), emptyFuel);
  assert.equal(stepGame(atCabin, "travel"), atCabin);
  assert.equal(game.day, 1);
});

test("cold and exhaustion have deterministic health costs", () => {
  const fragile = { ...createGame(), warmth: 1, energy: 19 };
  const next = stepGame(fragile, "rest");
  assert.equal(next.warmth, 0);
  assert.equal(next.energy, 41);
  assert.equal(next.health, 80);
});

test("reaching the cabin ends the run and terminal states cannot change", () => {
  let game = { ...createGame(), position: 3, warmth: 100, energy: 100, food: 4 };
  game = stepGame(game, "travel");
  assert.equal(game.position, 4);
  assert.equal(game.day, 1);
  assert.equal(game.outcome, "won");
  assert.equal(stepGame(game, "rest"), game);
});

test("a complete resource-aware route reaches the cabin within the limit", () => {
  const plan = ["forage", "travel", "fire", "travel", "forage", "travel", "rest", "fire", "travel"];
  const result = plan.reduce((state, action) => stepGame(state, action), createGame());
  assert.equal(result.outcome, "won");
  assert.equal(result.position, ROUTE.length - 1);
  assert.equal(result.day, 9);
  assert.ok(result.health > 0);
});

test("an exhausted run can lose without claiming a win", () => {
  const exhausted = { ...createGame(), day: 9, warmth: 1, health: 1, energy: 19 };
  const next = stepGame(exhausted, "rest");
  assert.equal(next.health, 0);
  assert.equal(next.outcome, "lost");
});

test("the ninth day is the final turn and keeps the displayed day in range", () => {
  const lastDay = { ...createGame(), day: 9, position: 2, warmth: 100, energy: 100, food: 4 };
  const next = stepGame(lastDay, "rest");
  assert.equal(next.outcome, "lost");
  assert.equal(next.day, 9);
});
