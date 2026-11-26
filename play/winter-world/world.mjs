import {
  TERRAIN, canTakeExpeditionAction, createDefaultScenario, createExpedition, generateScenario, paintScenario,
  parseScenario, resizeScenario, stepExpedition, validateScenario,
} from "./engine.mjs";

const STORAGE_KEY = "effy-winter-world-scenarios-v1";
const terrainLabel = {
  forest: ["Forest", "森林"], snow: ["Snow", "积雪"], ice: ["Ice", "冰面"], cliff: ["Cliff", "峭壁"],
};
const resourceLabel = { food: ["Food cache", "口粮补给"], wood: ["Firewood cache", "柴火补给"] };
const eventLabel = {
  start: ["The route is ready. Find the shelter and keep your supplies balanced.", "路线已准备好。找到避难所，并合理分配补给。"],
  rest: ["You pause to recover energy.", "你停下来休息，恢复精力。"],
  warm: ["You spend one bundle of wood on a small fire.", "你消耗一捆柴火，生起一小堆火。"],
  eat: ["You use one ration to regain strength.", "你吃了一份口粮，恢复体力。"],
  weather: ["The cold takes {amount} warmth.", "寒冷使体温下降 {amount} 点。"],
};
const byId = id => document.getElementById(id);
const editorView = byId("editor-view");
const playView = byId("play-view");
const editorMap = byId("editor-map");
const expeditionMap = byId("expedition-map");
const status = byId("editor-status");
const actions = [...document.querySelectorAll("[data-action]")];
let scenario = createDefaultScenario();
let expedition = null;
let brush = "terrain:forest";
let savedScenarios = readSaved();

function languageIndex() { return document.documentElement.lang.toLowerCase().startsWith("zh") ? 1 : 0; }
function say(en, zh) { return languageIndex() ? zh : en; }
function readSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(item => ({ name: String(item.name ?? "Saved map").slice(0, 40), scenario: parseScenario(JSON.stringify(item.scenario)) })).slice(0, 20) : [];
  } catch { return []; }
}
function persistSaved() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(savedScenarios)); return true; }
  catch { return false; }
}
function currentScenarioName() {
  const value = byId("map-name").value.trim().slice(0, 40);
  return value || say("Untitled route", "未命名路线");
}
function setScenario(next, message = "") {
  scenario = next;
  byId("map-width").value = String(next.width);
  byId("map-height").value = String(next.height);
  byId("scenario-seed").value = String(next.seed ?? 0);
  byId("map-name").value = next.name ?? "";
  renderEditor();
  if (message) status.textContent = message;
}

function cellDescription(index) {
  const tile = scenario.tiles[index];
  const x = index % scenario.width;
  const y = Math.floor(index / scenario.width);
  const labels = [terrainLabel[tile.terrain][languageIndex()]];
  if (x === scenario.start.x && y === scenario.start.y) labels.push(say("player start", "玩家起点"));
  if (x === scenario.shelter.x && y === scenario.shelter.y) labels.push(say("shelter", "避难所"));
  if (tile.resource) labels.push(`${resourceLabel[tile.resource.type][languageIndex()]} × ${tile.resource.amount}`);
  return `${say("Row", "第")}${y + 1} ${say("column", "列")}${x + 1}: ${labels.join(", ")}`;
}

function renderEditor() {
  editorMap.setAttribute("aria-label", say("Editable winter map", "可编辑的冬季地图"));
  editorMap.style.setProperty("--map-columns", scenario.width);
  editorMap.replaceChildren(...scenario.tiles.map((tile, index) => {
    const x = index % scenario.width;
    const y = Math.floor(index / scenario.width);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `world-tile terrain-${tile.terrain}`;
    button.setAttribute("aria-label", cellDescription(index));
    const marker = x === scenario.start.x && y === scenario.start.y ? "P"
      : x === scenario.shelter.x && y === scenario.shelter.y ? "⌂"
        : tile.resource ? (tile.resource.type === "food" ? "F" : "W") : "";
    button.textContent = marker || "";
    if (marker === "P") button.classList.add("tile-start");
    if (marker === "⌂") button.classList.add("tile-shelter");
    if (tile.resource) button.classList.add(`tile-resource-${tile.resource.type}`);
    button.addEventListener("click", () => {
      try {
        const next = paintScenario(scenario, index, brush);
        setScenario(next);
      } catch (error) { status.textContent = error.message; }
    });
    return button;
  }));
  const checked = validateScenario(scenario);
  byId("start-expedition").disabled = !checked.valid;
  status.classList.toggle("is-error", !checked.valid);
  status.textContent = checked.valid
    ? say("Route verified. Choose Start this expedition when the map is ready.", "路线已验证。地图准备好后，选择“开始这次远征”。")
    : checked.errors.join(" ");
  byId("resize-map").disabled = false;
}

function renderSavedList() {
  const select = byId("saved-maps");
  const current = select.value;
  const options = [new Option(say("Choose a saved map", "选择已保存地图"), "")];
  savedScenarios.forEach((item, index) => options.push(new Option(item.name, String(index))));
  select.replaceChildren(...options);
  if (savedScenarios[current]) select.value = current;
  byId("load-map").disabled = select.value === "";
}

function tileAria(state, tile, x, y) {
  const labels = [terrainLabel[tile.terrain][languageIndex()]];
  if (x === state.player.x && y === state.player.y) labels.push(say("player", "玩家"));
  if (x === state.scenario.shelter.x && y === state.scenario.shelter.y) labels.push(say("shelter", "避难所"));
  if (tile.resource) labels.push(resourceLabel[tile.resource.type][languageIndex()]);
  return `${say("Row", "第")}${y + 1} ${say("column", "列")}${x + 1}: ${labels.join(", ")}`;
}

function renderExpedition() {
  if (!expedition) return;
  const state = expedition;
  expeditionMap.style.setProperty("--map-columns", state.scenario.width);
  expeditionMap.setAttribute("aria-label", say("Expedition map. Focus here and use arrow keys to move.", "远征地图。聚焦此处并使用方向键移动。"));
  expeditionMap.replaceChildren(...state.scenario.tiles.map((tile, index) => {
    const x = index % state.scenario.width;
    const y = Math.floor(index / state.scenario.width);
    const cell = document.createElement("div");
    cell.className = `world-tile terrain-${tile.terrain}`;
    cell.id = `expedition-cell-${x}-${y}`;
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-label", tileAria(state, tile, x, y));
    cell.setAttribute("aria-selected", String(x === state.player.x && y === state.player.y));
    let marker = "";
    if (x === state.player.x && y === state.player.y) { marker = "P"; cell.classList.add("tile-start", "tile-player"); }
    else if (x === state.scenario.shelter.x && y === state.scenario.shelter.y) { marker = "⌂"; cell.classList.add("tile-shelter"); }
    else if (tile.resource) { marker = tile.resource.type === "food" ? "F" : "W"; cell.classList.add(`tile-resource-${tile.resource.type}`); }
    cell.textContent = marker;
    return cell;
  }));
  expeditionMap.setAttribute("aria-activedescendant", `expedition-cell-${state.player.x}-${state.player.y}`);
  byId("expedition-heading").textContent = state.scenario.name || currentScenarioName();
  byId("turn-value").textContent = `${state.turn} / 36`;
  byId("day-value").textContent = String(state.day);
  for (const key of ["health", "warmth", "energy"]) {
    byId(`${key}-value`).textContent = String(state[key]);
    byId(`${key}-meter`).value = state[key];
    byId(`${key}-meter`).setAttribute("aria-label", `${byId(`${key}-meter`).parentElement.querySelector("span").textContent}: ${state[key]}`);
  }
  byId("food-value").textContent = String(state.food);
  byId("wood-value").textContent = String(state.wood);
  actions.forEach(button => { button.disabled = !canTakeExpeditionAction(state, button.dataset.action); });
  const outcome = state.outcome === "won" ? say("Shelter reached. You made it through.", "抵达避难所，成功度过寒冬。")
    : state.outcome === "lost" ? say("The route became unsafe. Edit the world or try again.", "路线已无法继续。可以编辑地图后重试。") : "";
  const lastAction = state.log.at(-2) ?? state.log.at(-1);
  const actionFeedback = lastAction?.key?.startsWith("pickup-")
    ? say(`${lastAction.amount} ${lastAction.key === "pickup-food" ? "food rations" : "bundles of wood"} collected.`, `收集了 ${lastAction.amount} ${lastAction.key === "pickup-food" ? "份口粮" : "捆柴火"}。`)
    : lastAction?.key === "action" ? say(`Moved ${lastAction.action}.`, `已向${{ north: "北", east: "东", south: "南", west: "西" }[lastAction.action] ?? "前"}移动。`)
      : lastAction?.key === "rest" ? say("Energy recovered.", "精力已恢复。")
        : lastAction?.key === "warm" ? say("Fire built; warmth restored.", "已生火，体温得到恢复。")
          : lastAction?.key === "eat" ? say("A ration restored health and energy.", "进食后恢复了健康与精力。")
            : say("Find the shelter. Watch your warmth and energy.", "找到避难所，并留意体温与精力。");
  byId("expedition-status").textContent = outcome || actionFeedback;
  byId("expedition-result").textContent = outcome;
  byId("restart-expedition").disabled = false;
  const logs = state.log.slice(-8).map(entry => {
    const li = document.createElement("li");
    const text = entry.key.startsWith("pickup-")
      ? say(`${entry.amount} ${entry.key === "pickup-food" ? "food rations" : "bundles of wood"} collected.`, `收集了 ${entry.amount} ${entry.key === "pickup-food" ? "份口粮" : "捆柴火"}。`)
      : entry.key === "action" ? say(`Moved ${entry.action}.`, `向${{ north: "北", east: "东", south: "南", west: "西" }[entry.action] ?? "前"}移动。`)
        : eventLabel[entry.key]?.[languageIndex()]?.replace("{amount}", String(entry.amount)) ?? "";
    li.textContent = text;
    return li;
  });
  byId("expedition-log").replaceChildren(...logs);
}

document.querySelectorAll("[data-brush]").forEach(button => button.addEventListener("click", () => {
  brush = button.dataset.brush;
  document.querySelectorAll("[data-brush]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
}));
byId("resize-map").addEventListener("click", () => {
  try {
    setScenario(resizeScenario(scenario, Number(byId("map-width").value), Number(byId("map-height").value)), say("Map resized. Check the route before play.", "地图尺寸已调整，请在开始前检查路线。"));
  } catch (error) { status.textContent = error.message; }
});
byId("generate-map").addEventListener("click", () => {
  try {
    const seed = Number(byId("scenario-seed").value);
    const generated = generateScenario(seed, Number(byId("map-width").value), Number(byId("map-height").value));
    setScenario(generated, say(`Generated a traversable route from seed ${seed}.`, `已使用种子 ${seed} 生成可通行路线。`));
  } catch (error) { status.textContent = error.message; }
});
byId("reset-map").addEventListener("click", () => setScenario(createDefaultScenario(), say("Sample map restored.", "示例地图已恢复。")));
byId("save-map").addEventListener("click", () => {
  const checked = validateScenario(scenario);
  if (!checked.valid) { status.textContent = checked.errors.join(" "); return; }
  const name = currentScenarioName();
  const stored = { ...scenario, name };
  const duplicate = savedScenarios.findIndex(item => item.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (duplicate >= 0) savedScenarios[duplicate] = { name, scenario: stored };
  else if (savedScenarios.length < 20) savedScenarios.push({ name, scenario: stored });
  else { status.textContent = say("The local list holds 20 maps. Replace an existing name first.", "本机最多保存 20 张地图，请先使用已有名称覆盖。"); return; }
  if (!persistSaved()) { status.textContent = say("Browser storage is unavailable. The map remains usable in this tab, but it will not survive a reload.", "浏览器存储不可用。地图仍可在当前标签页使用，但刷新后不会保留。"); return; }
  renderSavedList();
  byId("saved-maps").value = String(duplicate >= 0 ? duplicate : savedScenarios.length - 1);
  byId("load-map").disabled = false;
  status.textContent = say(`Saved “${name}” in this browser.`, `已将“${name}”保存在此浏览器。`);
});
byId("saved-maps").addEventListener("change", () => { byId("load-map").disabled = byId("saved-maps").value === ""; });
byId("load-map").addEventListener("click", () => {
  const item = savedScenarios[Number(byId("saved-maps").value)];
  if (!item) { status.textContent = say("Choose a saved map first.", "请先选择已保存地图。"); return; }
  try { setScenario(parseScenario(JSON.stringify(item.scenario)), say(`Loaded “${item.name}”.`, `已载入“${item.name}”。`)); }
  catch (error) { status.textContent = error.message; }
});
byId("start-expedition").addEventListener("click", () => {
  scenario = { ...scenario, name: currentScenarioName() };
  const checked = validateScenario(scenario);
  if (!checked.valid) { status.textContent = checked.errors.join(" "); return; }
  expedition = createExpedition(scenario);
  editorView.hidden = true;
  playView.hidden = false;
  renderExpedition();
  byId("expedition-heading").focus();
});
byId("edit-world").addEventListener("click", () => {
  playView.hidden = true;
  editorView.hidden = false;
  scenario = { ...expedition.scenario, name: byId("expedition-heading").textContent };
  renderEditor();
  byId("editor-heading").focus();
});
function act(action) { expedition = stepExpedition(expedition, action); renderExpedition(); }
actions.forEach(button => button.addEventListener("click", () => act(button.dataset.action)));
byId("restart-expedition").addEventListener("click", () => { expedition = createExpedition(scenario); renderExpedition(); byId("expedition-heading").focus(); });
expeditionMap.addEventListener("keydown", event => {
  const action = { ArrowUp: "north", ArrowRight: "east", ArrowDown: "south", ArrowLeft: "west" }[event.key];
  if (!action) return;
  event.preventDefault();
  act(action);
});
function refreshLocale() {
  const labelIndex = languageIndex();
  document.querySelectorAll("[data-aria-en][data-aria-zh]").forEach(element => {
    element.setAttribute("aria-label", labelIndex ? element.dataset.ariaZh : element.dataset.ariaEn);
  });
  document.querySelector(".direction-pad")?.setAttribute("aria-label", say("Movement controls", "移动控制"));
  byId("expedition-log").setAttribute("aria-label", say("Expedition journal", "远征记录"));
  renderEditor();
  renderSavedList();
  if (expedition) renderExpedition();
}
byId("map-name").addEventListener("input", () => { if (expedition) byId("expedition-heading").textContent = currentScenarioName(); });
new MutationObserver(refreshLocale).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
byId("map-width").value = String(scenario.width);
byId("map-height").value = String(scenario.height);
refreshLocale();
