import { ROUTE, canTakeAction, createGame, stepGame } from "./engine.mjs";

const words = {
  start: ["The cabin is four stops north. Keep moving, but watch the cold.", "木屋在北方四站之外。继续前行，同时留意寒冷。"],
  forage: ["You search the area: +{food} provisions, +{fuel} firewood.", "你搜寻了此处：口粮 +{food}，柴火 +{fuel}。"],
  fire: ["You build a small fire and warm up before nightfall.", "你生起一小堆火，在天黑前暖和了一些。"],
  travel: ["You reach {place}. The crossing takes energy and warmth.", "你抵达了{place}。这段路消耗精力与体温。"],
  rest: ["You pause to recover some energy.", "你停下来休息，恢复了一些精力。"],
  eat: ["You use one provision to regain a little strength.", "你吃了一份口粮，恢复了一些体力。"],
  night: ["Night settles in. The cold takes {cold} warmth.", "夜色降临，寒冷使体温下降 {cold} 点。"],
  lost: ["The route is too dangerous to continue. Start a new journey.", "这段旅程已无法继续。请重新开始。"],
  won: ["You reach the cabin. The journey is complete.", "你抵达木屋，旅程完成。"],
};

const gameRoot = document.querySelector(".frost-page");
const actionButtons = [...document.querySelectorAll("[data-action]")];
const routeNodes = [...document.querySelectorAll("[data-place]")];
const eventLog = document.querySelector("#event-log");
const status = document.querySelector("#game-status");
const routeMap = document.querySelector("#route-map");
const resetButton = document.querySelector("#reset-game");
const values = {
  day: document.querySelector("#day-value"), health: document.querySelector("#health-value"),
  warmth: document.querySelector("#warmth-value"), energy: document.querySelector("#energy-value"),
  food: document.querySelector("#food-value"), fuel: document.querySelector("#fuel-value"),
};
const meters = {
  health: document.querySelector("#health-meter"), warmth: document.querySelector("#warmth-meter"), energy: document.querySelector("#energy-meter"),
};
let game = createGame();
const languageIndex = () => document.documentElement.lang.toLowerCase().startsWith("zh") ? 1 : 0;
const placeName = (index, lang = languageIndex()) => ROUTE[index][lang === 1 ? "zh" : "en"];
const formatEvent = event => words[event.key][languageIndex()].replace(/\{(\w+)\}/g, (_, key) => {
  if (key === "place") return placeName(event.args.place);
  return String(event.args[key]);
});

function render() {
  const lang = languageIndex();
  routeMap.setAttribute("aria-label", lang ? "从松林到木屋的路线" : "Route from pine forest to cabin");
  values.day.textContent = String(game.day);
  values.health.textContent = String(game.health);
  values.warmth.textContent = String(game.warmth);
  values.energy.textContent = String(game.energy);
  values.food.textContent = String(game.food);
  values.fuel.textContent = String(game.fuel);
  for (const [key, meter] of Object.entries(meters)) {
    meter.value = game[key];
    meter.setAttribute("aria-label", `${meter.labels?.[0]?.textContent ?? key}: ${game[key]}%`);
  }
  document.querySelector("#place-name").textContent = placeName(game.position, lang);
  routeNodes.forEach((node, index) => {
    node.classList.toggle("is-current", index === game.position);
    node.classList.toggle("is-passed", index < game.position);
    if (index === game.position) node.setAttribute("aria-current", "location");
    else node.removeAttribute("aria-current");
  });
  const cooling = [4, 10, 8, 16, 6, 12, 18, 10][(game.day - 1) % 8];
  document.querySelector("#weather-note").textContent = lang ? `入夜后路线体温将下降 ${cooling} 点。` : `Night cools the route by ${cooling} points.`;
  actionButtons.forEach(button => { button.disabled = !canTakeAction(game, button.dataset.action); });
  resetButton.disabled = false;
  eventLog.replaceChildren(...game.log.slice(-7).map(entry => {
    const li = document.createElement("li");
    li.textContent = formatEvent(entry);
    return li;
  }));
  const outcomeMessage = game.outcome === "won" ? words.won[lang] : game.outcome === "lost" ? words.lost[lang] : "";
  status.textContent = outcomeMessage || (lang ? "选择一项行动。每次选择都会推进一天。" : "Choose an action. Each choice advances one day.");
  gameRoot.dataset.outcome = game.outcome;
}

actionButtons.forEach(button => button.addEventListener("click", () => {
  game = stepGame(game, button.dataset.action);
  render();
}));
resetButton.addEventListener("click", () => { game = createGame(); render(); });
new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
render();
