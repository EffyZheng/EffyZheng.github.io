export const TERRAIN = Object.freeze({
  forest: { key: "forest", passable: true, energy: 4, cold: 0 },
  snow: { key: "snow", passable: true, energy: 6, cold: 2 },
  ice: { key: "ice", passable: true, energy: 8, cold: 5 },
  cliff: { key: "cliff", passable: false, energy: Infinity, cold: Infinity },
});

export const MIN_SIZE = 5;
export const MAX_SIZE = 12;
export const TURN_LIMIT = 36;
const DIRECTIONS = {
  north: { x: 0, y: -1 }, east: { x: 1, y: 0 },
  south: { x: 0, y: 1 }, west: { x: -1, y: 0 },
};
const WEATHER = [2, 4, 3, 6, 1, 5, 3, 2];

const coordIsValid = (point, width, height) => Number.isInteger(point?.x)
  && Number.isInteger(point?.y) && point.x >= 0 && point.y >= 0
  && point.x < width && point.y < height;
const tileIndex = (scenario, point) => point.y * scenario.width + point.x;
const copyScenario = scenario => ({
  ...scenario,
  start: { ...scenario.start },
  shelter: { ...scenario.shelter },
  tiles: scenario.tiles.map(tile => ({ ...tile, resource: tile.resource ? { ...tile.resource } : null })),
});

function createTiles(width, height) {
  return Array.from({ length: width * height }, () => ({ terrain: "forest", resource: null }));
}

export function createDefaultScenario() {
  const width = 9;
  const height = 7;
  const tiles = createTiles(width, height);
  for (let x = 0; x < width; x++) {
    tiles[x].terrain = "cliff";
    tiles[(height - 1) * width + x].terrain = "cliff";
  }
  for (let y = 0; y < height; y++) {
    tiles[y * width].terrain = "cliff";
    tiles[y * width + width - 1].terrain = "cliff";
  }
  for (let x = 1; x < width - 1; x++) tiles[3 * width + x].terrain = x === 4 ? "ice" : x === 3 ? "snow" : "forest";
  tiles[2 * width + 2].resource = { type: "food", amount: 2 };
  tiles[4 * width + 5].resource = { type: "wood", amount: 2 };
  tiles[2 * width + 6].resource = { type: "food", amount: 1 };
  return { id: "northbound-sample", name: "Northbound sample", seed: 2026, width, height, start: { x: 1, y: 3 }, shelter: { x: 7, y: 3 }, tiles };
}

function randomFor(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 0x100000000;
  };
}

export function generateScenario(seed, width = 9, height = 7) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) throw new RangeError("Seed must be an integer from 0 to 2147483647.");
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < MIN_SIZE || height < MIN_SIZE || width > MAX_SIZE || height > MAX_SIZE) {
    throw new RangeError(`Scenario dimensions must be between ${MIN_SIZE} and ${MAX_SIZE} tiles.`);
  }
  const random = randomFor(seed);
  const terrainKinds = ["forest", "forest", "snow", "ice", "cliff"];
  const tiles = createTiles(width, height).map(() => ({ terrain: terrainKinds[Math.floor(random() * terrainKinds.length)], resource: null }));
  const start = { x: 1, y: Math.floor(height / 2) };
  const shelter = { x: width - 2, y: Math.floor(height / 2) };
  // Carve a two-segment route first, so each generated world has a reachable goal.
  const bendY = Math.max(1, Math.min(height - 2, start.y + (random() < .5 ? -1 : 1)));
  for (let x = start.x; x <= shelter.x; x++) {
    tiles[start.y * width + x].terrain = "forest";
    tiles[bendY * width + x].terrain = "forest";
  }
  for (let y = Math.min(start.y, bendY); y <= Math.max(start.y, bendY); y++) tiles[y * width + shelter.x].terrain = "forest";
  tiles[tileIndex({ width }, start)].terrain = "forest";
  tiles[tileIndex({ width }, shelter)].terrain = "forest";
  for (let index = 0; index < tiles.length; index++) {
    const point = { x: index % width, y: Math.floor(index / width) };
    if (point.x === start.x && point.y === start.y || point.x === shelter.x && point.y === shelter.y) continue;
    if (random() < .105 && TERRAIN[tiles[index].terrain].passable) {
      tiles[index].resource = { type: random() < .58 ? "food" : "wood", amount: 1 + Math.floor(random() * 3) };
    }
  }
  return { id: `seed-${seed}`, name: `Generated route ${seed}`, seed, width, height, start, shelter, tiles };
}

function reachable(scenario) {
  const start = tileIndex(scenario, scenario.start);
  const goal = tileIndex(scenario, scenario.shelter);
  const visited = new Set([start]);
  const queue = [scenario.start];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current.x === scenario.shelter.x && current.y === scenario.shelter.y) return true;
    for (const direction of Object.values(DIRECTIONS)) {
      const next = { x: current.x + direction.x, y: current.y + direction.y };
      if (!coordIsValid(next, scenario.width, scenario.height)) continue;
      const index = tileIndex(scenario, next);
      if (visited.has(index) || !TERRAIN[scenario.tiles[index].terrain]?.passable) continue;
      visited.add(index);
      queue.push(next);
    }
  }
  return visited.has(goal);
}

export function validateScenario(scenario) {
  const errors = [];
  if (!scenario || typeof scenario !== "object") return { valid: false, errors: ["Scenario must be an object."] };
  if (!Number.isInteger(scenario.width) || !Number.isInteger(scenario.height) || scenario.width < MIN_SIZE || scenario.height < MIN_SIZE || scenario.width > MAX_SIZE || scenario.height > MAX_SIZE) {
    errors.push(`Map dimensions must be between ${MIN_SIZE} and ${MAX_SIZE} tiles.`);
  }
  if (errors.length) return { valid: false, errors };
  if (scenario.seed !== undefined && (!Number.isInteger(scenario.seed) || scenario.seed < 0 || scenario.seed > 2147483647)) errors.push("Scenario seed must be an integer from 0 to 2147483647.");
  if (scenario.name !== undefined && (typeof scenario.name !== "string" || scenario.name.length > 40)) errors.push("Scenario name must be 40 characters or fewer.");
  if (!Array.isArray(scenario.tiles) || scenario.tiles.length !== scenario.width * scenario.height) errors.push("Map tile count does not match its dimensions.");
  else scenario.tiles.forEach((tile, index) => {
    if (!TERRAIN[tile?.terrain]) errors.push(`Tile ${index + 1} has an unknown terrain.`);
    if (tile?.resource && (!["food", "wood"].includes(tile.resource.type) || !Number.isInteger(tile.resource.amount) || tile.resource.amount < 1 || tile.resource.amount > 9)) errors.push(`Tile ${index + 1} has an invalid resource.`);
    if (tile?.resource && TERRAIN[tile.terrain] && !TERRAIN[tile.terrain].passable) errors.push(`Tile ${index + 1} cannot hold a resource on impassable terrain.`);
  });
  if (!coordIsValid(scenario.start, scenario.width, scenario.height)) errors.push("Player start must be inside the map.");
  if (!coordIsValid(scenario.shelter, scenario.width, scenario.height)) errors.push("Shelter must be inside the map.");
  if (errors.length) return { valid: false, errors };
  if (scenario.start.x === scenario.shelter.x && scenario.start.y === scenario.shelter.y) errors.push("Player start and shelter must use different tiles.");
  if (scenario.tiles[tileIndex(scenario, scenario.start)]?.resource) errors.push("Player start must not overlap a supply cache.");
  if (scenario.tiles[tileIndex(scenario, scenario.shelter)]?.resource) errors.push("Shelter must not overlap a supply cache.");
  if (!TERRAIN[scenario.tiles[tileIndex(scenario, scenario.start)]?.terrain]?.passable) errors.push("Player start must be on passable terrain.");
  if (!TERRAIN[scenario.tiles[tileIndex(scenario, scenario.shelter)]?.terrain]?.passable) errors.push("Shelter must be on passable terrain.");
  if (!errors.length && !reachable(scenario)) errors.push("No traversable path connects the player start and shelter.");
  return { valid: errors.length === 0, errors };
}

export function paintScenario(scenario, index, brush) {
  if (!Number.isInteger(index) || index < 0 || index >= scenario.tiles.length) throw new RangeError("Tile index is outside the map.");
  const next = copyScenario(scenario);
  const point = { x: index % next.width, y: Math.floor(index / next.width) };
  if (brush.startsWith("terrain:")) {
    const terrain = brush.slice(8);
    if (!TERRAIN[terrain]) throw new RangeError("Unknown terrain brush.");
    next.tiles[index].terrain = terrain;
    if (!TERRAIN[terrain].passable) next.tiles[index].resource = null;
  } else if (brush === "start") {
    next.start = point;
    next.tiles[index].resource = null;
    if (!TERRAIN[next.tiles[index].terrain].passable) next.tiles[index].terrain = "forest";
  } else if (brush === "shelter") {
    next.shelter = point;
    next.tiles[index].resource = null;
    if (!TERRAIN[next.tiles[index].terrain].passable) next.tiles[index].terrain = "forest";
  } else if (brush === "resource:food" || brush === "resource:wood") {
    if (point.x === next.start.x && point.y === next.start.y || point.x === next.shelter.x && point.y === next.shelter.y) throw new RangeError("Supplies must use a different tile from the player start and shelter.");
    next.tiles[index].resource = { type: brush.slice(9), amount: 1 };
  } else if (brush === "resource:erase") {
    next.tiles[index].resource = null;
  } else throw new RangeError("Unknown editor brush.");
  return next;
}

export function resizeScenario(scenario, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < MIN_SIZE || height < MIN_SIZE || width > MAX_SIZE || height > MAX_SIZE) {
    throw new RangeError(`Map dimensions must be between ${MIN_SIZE} and ${MAX_SIZE} tiles.`);
  }
  const tiles = createTiles(width, height);
  for (let y = 0; y < Math.min(height, scenario.height); y++) {
    for (let x = 0; x < Math.min(width, scenario.width); x++) {
      const old = scenario.tiles[y * scenario.width + x];
      tiles[y * width + x] = { ...old, resource: old.resource ? { ...old.resource } : null };
    }
  }
  const clampPoint = point => ({ x: Math.min(width - 1, point.x), y: Math.min(height - 1, point.y) });
  const next = { ...scenario, width, height, tiles, start: clampPoint(scenario.start), shelter: clampPoint(scenario.shelter) };
  if (next.start.x === next.shelter.x && next.start.y === next.shelter.y) next.shelter = { x: width - 1, y: height - 1 };
  return next;
}

export function parseScenario(serialized) {
  let scenario;
  try { scenario = JSON.parse(serialized); } catch { throw new SyntaxError("Scenario text is not valid JSON."); }
  const checked = validateScenario(scenario);
  if (!checked.valid) throw new TypeError(`Invalid scenario: ${checked.errors.join(" ")}`);
  return copyScenario(scenario);
}

export function createExpedition(scenario, turn = 0) {
  const checked = validateScenario(scenario);
  if (!checked.valid) throw new TypeError(`Cannot start this map: ${checked.errors.join(" ")}`);
  if (!Number.isInteger(turn) || turn < 0) throw new RangeError("Turn must be a non-negative integer.");
  return {
    scenario: { ...copyScenario(scenario), seed: scenario.seed ?? 0 }, player: { ...scenario.start }, turn, day: Math.floor(turn / 4) + 1,
    health: 100, warmth: 78, energy: 82, food: 2, wood: 1,
    outcome: "playing", log: [{ key: "start" }],
  };
}

const clamp = value => Math.max(0, Math.min(100, value));

export function canTakeExpeditionAction(expedition, action) {
  if (!expedition || expedition.outcome !== "playing") return false;
  if (Object.hasOwn(DIRECTIONS, action)) return true;
  if (action === "rest") return expedition.energy < 100;
  if (action === "warm") return expedition.wood > 0 && expedition.warmth < 100;
  if (action === "eat") return expedition.food > 0 && (expedition.health < 100 || expedition.energy < 100);
  return false;
}

export function stepExpedition(previous, action) {
  if (previous.outcome !== "playing") return previous;
  if (!canTakeExpeditionAction(previous, action)) return previous;
  const next = { ...previous, player: { ...previous.player }, scenario: copyScenario(previous.scenario), log: [...previous.log] };
  const event = { key: "action", action };
  const direction = DIRECTIONS[action];
  let terrain = "forest";
  if (direction) {
    const destination = { x: next.player.x + direction.x, y: next.player.y + direction.y };
    if (!coordIsValid(destination, next.scenario.width, next.scenario.height)) return previous;
    const target = next.scenario.tiles[tileIndex(next.scenario, destination)];
    const rules = TERRAIN[target.terrain];
    if (!rules?.passable) return previous;
    next.player = destination;
    terrain = target.terrain;
    next.energy = clamp(next.energy - rules.energy);
    if (target.resource) {
      if (target.resource.type === "food") next.food += target.resource.amount;
      else next.wood += target.resource.amount;
      event.key = `pickup-${target.resource.type}`;
      event.amount = target.resource.amount;
      target.resource = null;
    }
  } else if (action === "rest") {
    next.energy = clamp(next.energy + 24);
    event.key = "rest";
  } else if (action === "warm") {
    next.wood -= 1;
    next.warmth = clamp(next.warmth + 30);
    event.key = "warm";
  } else if (action === "eat") {
    next.food -= 1;
    next.energy = clamp(next.energy + 10);
    next.health = clamp(next.health + 8);
    event.key = "eat";
  } else return previous;

  next.turn += 1;
  next.day = Math.floor(next.turn / 4) + 1;
  const weather = WEATHER[(next.turn + (next.scenario.seed ?? 0)) % WEATHER.length];
  next.warmth = clamp(next.warmth - weather - TERRAIN[terrain].cold);
  if (next.warmth === 0) next.health = clamp(next.health - 12);
  if (next.energy === 0) next.health = clamp(next.health - 6);
  next.log.push(event, { key: "weather", amount: weather });
  if (next.health <= 0 || next.turn >= TURN_LIMIT) next.outcome = "lost";
  else if (next.player.x === next.scenario.shelter.x && next.player.y === next.scenario.shelter.y) next.outcome = "won";
  return next;
}
