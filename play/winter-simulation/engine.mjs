export const ROUTE = [
  { id: "forest", en: "Pine forest", zh: "松林" },
  { id: "ridge", en: "Wind ridge", zh: "风脊" },
  { id: "creek", en: "Frozen creek", zh: "冰溪" },
  { id: "pass", en: "North pass", zh: "北隘口" },
  { id: "shelter", en: "Cabin", zh: "木屋" },
];

const NIGHT_COLD = [4, 10, 8, 16, 6, 12, 18, 10];
const CACHE = [
  { food: 2, fuel: 1 },
  { food: 0, fuel: 2 },
  { food: 2, fuel: 0 },
  { food: 1, fuel: 1 },
];

export function createGame() {
  return {
    day: 1,
    health: 100,
    warmth: 72,
    energy: 64,
    food: 2,
    fuel: 1,
    position: 0,
    searched: [],
    outcome: "playing",
    log: [{ key: "start", args: {} }],
  };
}

const clamp = (value, max = 100) => Math.max(0, Math.min(max, value));

export function stepGame(previous, action) {
  if (previous.outcome !== "playing") return previous;
  const next = { ...previous, searched: [...previous.searched], log: [...previous.log] };
  let travelCold = 0;
  let event;

  if (action === "forage") {
    if (next.position >= CACHE.length || next.searched.includes(next.position)) return previous;
    const cache = CACHE[next.position];
    next.food += cache.food;
    next.fuel += cache.fuel;
    next.searched.push(next.position);
    event = { key: "forage", args: { food: cache.food, fuel: cache.fuel } };
  } else if (action === "fire") {
    if (next.fuel < 1) return previous;
    next.fuel -= 1;
    next.warmth = clamp(next.warmth + 26);
    event = { key: "fire", args: {} };
  } else if (action === "travel") {
    if (next.position >= ROUTE.length - 1) return previous;
    next.position += 1;
    next.energy = clamp(next.energy - 12);
    if (next.food > 0) next.food -= 1;
    else next.health = clamp(next.health - 12);
    travelCold = 7;
    event = { key: "travel", args: { place: next.position } };
  } else if (action === "rest") {
    next.energy = clamp(next.energy + 22);
    event = { key: "rest", args: {} };
  } else if (action === "eat") {
    if (next.food < 1) return previous;
    next.food -= 1;
    next.energy = clamp(next.energy + 10);
    next.health = clamp(next.health + 8);
    event = { key: "eat", args: {} };
  } else {
    return previous;
  }

  const cold = NIGHT_COLD[(next.day - 1) % NIGHT_COLD.length];
  next.warmth = clamp(next.warmth - cold - travelCold);
  if (next.warmth === 0) next.health = clamp(next.health - 20);
  if (next.energy < 20) next.health = clamp(next.health - 5);
  next.log.push(event, { key: "night", args: { cold } });
  if (next.health <= 0) next.outcome = "lost";
  else if (next.position === ROUTE.length - 1) next.outcome = "won";
  else if (next.day >= 9) next.outcome = "lost";
  else next.day += 1;
  return next;
}

export function canTakeAction(game, action) {
  if (game.outcome !== "playing") return false;
  if (action === "fire") return game.fuel > 0;
  if (action === "eat") return game.food > 0;
  if (action === "travel") return game.position < ROUTE.length - 1;
  if (action === "forage") return game.position < CACHE.length && !game.searched.includes(game.position);
  return action === "rest";
}
