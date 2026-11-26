import test from "node:test";
import assert from "node:assert/strict";
import {
  TERRAIN, createDefaultScenario, createExpedition, generateScenario,
  canTakeExpeditionAction, paintScenario, parseScenario, resizeScenario, stepExpedition, validateScenario,
} from "./engine.mjs";

test("default world is a valid rectangular scenario with a traversable shelter route", () => {
  const scenario = createDefaultScenario();
  assert.equal(validateScenario(scenario).valid, true);
  assert.equal(scenario.tiles.length, scenario.width * scenario.height);
  assert.ok(scenario.start.x < scenario.shelter.x);
});

test("seeded scenario generation is reproducible and keeps a route open", () => {
  const first = generateScenario(915, 11, 8);
  assert.deepEqual(first, generateScenario(915, 11, 8));
  assert.equal(validateScenario(first).valid, true);
  assert.throws(() => generateScenario(-1), /seed/i);
});

test("editor brushes place terrain, endpoints and resources without aliasing the source", () => {
  const source = createDefaultScenario();
  const index = source.width * 2 + 2;
  const cliff = paintScenario(source, index, "terrain:cliff");
  assert.equal(cliff.tiles[index].terrain, "cliff");
  assert.equal(source.tiles[index].terrain, "forest");
  const start = paintScenario(cliff, index, "start");
  assert.deepEqual(start.start, { x: 2, y: 2 });
  assert.equal(start.tiles[index].terrain, "forest");
  const resourceIndex = index + 1;
  assert.equal(paintScenario(start, resourceIndex, "resource:food").tiles[resourceIndex].resource.type, "food");
  assert.equal(paintScenario(start, resourceIndex, "resource:wood").tiles[resourceIndex].resource.type, "wood");
  assert.equal(paintScenario(start, resourceIndex, "resource:erase").tiles[resourceIndex].resource, null);
  assert.throws(() => paintScenario(source, source.tiles.length, "start"), /tile/i);
  assert.throws(() => paintScenario(source, 0, "terrain:lava"), /brush/i);
  assert.throws(() => paintScenario(source, source.start.y * source.width + source.start.x, "resource:food"), /start|shelter/i);
});

test("editor can construct an invalid map and validator explains a blocked shelter", () => {
  let scenario = createDefaultScenario();
  for (let y = 1; y < scenario.height - 1; y++) scenario = paintScenario(scenario, y * scenario.width + 4, "terrain:cliff");
  const checked = validateScenario(scenario);
  assert.equal(checked.valid, false);
  assert.ok(checked.errors.some(error => /path/i.test(error)));
});

test("dimension changes preserve overlapping tiles and clamp endpoints", () => {
  const small = resizeScenario(createDefaultScenario(), 6, 5);
  assert.equal(small.tiles.length, 30);
  assert.equal(small.width, 6);
  assert.ok(small.start.x < 6 && small.start.y < 5);
  assert.ok(small.shelter.x < 6 && small.shelter.y < 5);
  assert.equal(validateScenario(small).valid, true);
  assert.throws(() => resizeScenario(small, 4, 5), /dimensions/i);
});

test("terrain blocks movement and passable terrain changes energy and cold costs", () => {
  let scenario = createDefaultScenario();
  const target = { x: scenario.start.x + 1, y: scenario.start.y };
  scenario = paintScenario(scenario, target.y * scenario.width + target.x, "terrain:cliff");
  let state = createExpedition(scenario);
  const blocked = stepExpedition(state, "east");
  assert.equal(blocked, state);
  scenario = paintScenario(scenario, target.y * scenario.width + target.x, "terrain:ice");
  state = createExpedition(scenario);
  const icy = stepExpedition(state, "east");
  scenario = paintScenario(scenario, target.y * scenario.width + target.x, "terrain:forest");
  const forest = stepExpedition(createExpedition(scenario), "east");
  assert.ok(icy.energy < forest.energy);
  assert.ok(icy.warmth < forest.warmth);
});

test("resource pickups enter inventory and are removed from the world", () => {
  let scenario = createDefaultScenario();
  const tile = { x: scenario.start.x + 1, y: scenario.start.y };
  scenario = paintScenario(scenario, tile.y * scenario.width + tile.x, "resource:food");
  const next = stepExpedition(createExpedition(scenario), "east");
  assert.equal(next.food, 3);
  assert.equal(next.scenario.tiles[tile.y * scenario.width + tile.x].resource, null);
  assert.ok(next.log.some(entry => entry.key === "pickup-food"));
});

test("survival actions spend the right inventory and every valid action advances a turn", () => {
  let state = createExpedition(createDefaultScenario());
  const warmed = stepExpedition(state, "warm");
  assert.equal(warmed.wood, 0);
  assert.equal(warmed.turn, 1);
  assert.ok(warmed.warmth > state.warmth);
  const fed = stepExpedition(warmed, "eat");
  assert.equal(fed.food, state.food - 1);
  assert.equal(fed.turn, 2);
  const rested = stepExpedition(fed, "rest");
  assert.ok(rested.energy > fed.energy);
  assert.equal(rested.turn, 3);
});

test("shelter arrival wins and exhaustion, weather and turn cap produce losses", () => {
  const scenario = createDefaultScenario();
  const adjacent = { x: scenario.shelter.x - 1, y: scenario.shelter.y };
  const tiles = scenario.tiles.map(tile => ({ ...tile }));
  const updated = { ...scenario, start: adjacent, tiles };
  const win = stepExpedition(createExpedition(updated), "east");
  assert.equal(win.outcome, "won");
  const dying = createExpedition(updated);
  dying.warmth = 1; dying.health = 1;
  assert.equal(stepExpedition(dying, "east").outcome, "lost");
  const cold = createExpedition(scenario);
  cold.warmth = 1; cold.health = 10;
  assert.equal(stepExpedition(cold, "rest").outcome, "lost");
  const capped = createExpedition(scenario);
  capped.turn = 35;
  assert.equal(stepExpedition(capped, "rest").outcome, "lost");
});

test("invalid actions and terminal games do not mutate the expedition", () => {
  const state = createExpedition(createDefaultScenario());
  assert.equal(stepExpedition(state, "northwest"), state);
  const terminal = { ...state, outcome: "lost" };
  assert.equal(stepExpedition(terminal, "rest"), terminal);
});

test("scenario serialization accepts valid local data and rejects malformed maps", () => {
  const source = createDefaultScenario();
  assert.deepEqual(parseScenario(JSON.stringify(source)), source);
  assert.throws(() => parseScenario("{}"), /scenario/i);
  const broken = { ...source, tiles: [] };
  assert.throws(() => parseScenario(JSON.stringify(broken)), /tile|path/i);
  assert.equal(validateScenario({ ...source, seed: "invalid" }).valid, false);
  const cliffSupply = { ...source, tiles: source.tiles.map((tile, index) => index === 10 ? { terrain: "cliff", resource: { type: "food", amount: 1 } } : tile) };
  assert.equal(validateScenario(cliffSupply).valid, false);
  assert.equal(validateScenario({ ...source, name: "x".repeat(41) }).valid, false);
});

test("survival actions disable wasteful choices and reject them without advancing time", () => {
  const full = createExpedition(createDefaultScenario());
  full.energy = 100;
  full.warmth = 100;
  assert.equal(canTakeExpeditionAction(full, "rest"), false);
  assert.equal(canTakeExpeditionAction(full, "warm"), false);
  const fed = { ...full, health: 100 };
  assert.equal(canTakeExpeditionAction(fed, "eat"), false);
  assert.equal(stepExpedition(full, "rest"), full);
  assert.equal(stepExpedition(full, "warm"), full);
  assert.equal(stepExpedition(fed, "eat"), fed);
});
