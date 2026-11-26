import { createSearch, parseMaze } from './search.mjs';

const maps = {
  corners: {
    en: 'Winding corridor', zh: '蜿蜒走廊',
    rows: ['S....', '.##..', '...#.', '.##.G'],
  },
  weighted: {
    en: 'Costly ground', zh: '高代价地形',
    rows: ['S~..G', '.....', '#####'],
  },
  open: {
    en: 'Open field', zh: '开放区域',
    rows: ['S......', '.......', '..##...', '.......', '......G'],
  },
};
const algorithmNames = { bfs: 'BFS', dijkstra: 'Dijkstra', astar: 'A*' };
const grid = document.querySelector('#maze-grid');
const algorithmSelect = document.querySelector('#algorithm-select');
const mazeSelect = document.querySelector('#maze-select');
const stepButton = document.querySelector('#step-search');
const runButton = document.querySelector('#run-search');
const resetButton = document.querySelector('#reset-search');
const status = document.querySelector('#search-status');
const title = document.querySelector('#maze-title');
const expandedCount = document.querySelector('#expanded-count');
const frontierCount = document.querySelector('#frontier-count');
const pathCost = document.querySelector('#path-cost');
const explanation = document.querySelector('#step-explanation');
let engine;
let state;
let interval;
let stepNumber = 0;

function language() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; }
function text(en, zh) { return language() === 'zh' ? zh : en; }

function render() {
  const maze = engine.maze;
  const route = new Set(state.path);
  const explored = new Set(state.expanded);
  const frontier = new Set(state.open);
  grid.style.setProperty('--cols', maze.width);
  grid.replaceChildren();
  for (let i = 0; i < maze.width * maze.height; i += 1) {
    const tile = maze.at(i);
    const cell = document.createElement('span');
    const classes = ['maze-cell'];
    if (tile === '#') classes.push('wall');
    else if (tile === 'S') classes.push('start');
    else if (tile === 'G') classes.push('goal');
    else if (tile === '~') classes.push('terrain');
    else if (route.has(i)) classes.push('route');
    else if (i === state.current) classes.push('current', 'visited');
    else if (explored.has(i)) classes.push('visited');
    else if (frontier.has(i)) classes.push('frontier');
    cell.className = classes.join(' ');
    cell.textContent = tile === 'S' || tile === 'G' ? tile : tile === '~' ? '5' : tile === '#' ? '' : '·';
    grid.append(cell);
  }
  grid.setAttribute('aria-label', text(`${algorithmNames[state.algorithm]} search visualization. ${state.expansionCount} nodes expanded, ${state.frontierCount} nodes in frontier.${state.done ? state.reachable ? ` Route cost ${state.cost}.` : ' Goal unreachable.' : ''}`, `${algorithmNames[state.algorithm]} 搜索可视化。已扩展 ${state.expansionCount} 个节点，前沿中有 ${state.frontierCount} 个节点。${state.done ? state.reachable ? ` 路线代价 ${state.cost}。` : ' 无法到达目标。' : ''}`));
  expandedCount.textContent = String(state.expansionCount);
  frontierCount.textContent = String(state.frontierCount);
  pathCost.textContent = state.reachable ? String(state.cost) : '—';
  stepButton.disabled = state.done;
  resetButton.disabled = false;
  if (state.done) {
    stopRun();
    runButton.textContent = text('Run search', '运行搜索');
    status.textContent = state.reachable
      ? text(`${algorithmNames[state.algorithm]} found a route: cost ${state.cost}, ${state.path.length - 1} moves, ${state.expansionCount} expanded nodes.`, `${algorithmNames[state.algorithm]} 找到路线：总代价 ${state.cost}，${state.path.length - 1} 步，扩展 ${state.expansionCount} 个节点。`)
      : text(`${algorithmNames[state.algorithm]} exhausted the frontier; the goal is unreachable.`, `${algorithmNames[state.algorithm]} 已搜索完前沿节点，但目标无法到达。`);
    explanation.textContent = state.reachable
      ? text('The highlighted path is reconstructed from the parent links stored during this run.', '高亮路径由本次搜索中记录的父节点关系回溯得到。')
      : text('Every reachable node has been explored, so no path exists in this map.', '所有可达节点均已探索，因此这张地图中不存在通路。');
  }
}

function stopRun() {
  if (interval) clearInterval(interval);
  interval = undefined;
  status.setAttribute('aria-live', 'polite');
}

function advance() {
  state = engine.step();
  stepNumber += 1;
  if (!state.done) {
    const current = state.current == null ? '—' : `(${Math.floor(state.current / engine.maze.width)}, ${state.current % engine.maze.width})`;
    status.textContent = text(`${algorithmNames[state.algorithm]} step ${stepNumber}: expanded ${current}; frontier has ${state.frontierCount} node${state.frontierCount === 1 ? '' : 's'}.`, `${algorithmNames[state.algorithm]} 第 ${stepNumber} 步：扩展 ${current}；前沿中有 ${state.frontierCount} 个节点。`);
    explanation.textContent = text('The current node is removed from the frontier; each legal neighbor is added when this route improves its best-known cost.', '当前节点从前沿取出；如果新路线能改善已知代价，就把相邻可通行节点加入前沿。');
  }
  render();
}

function stopAndInit() {
  stopRun();
  const map = maps[mazeSelect.value];
  title.dataset.en = map.en;
  title.dataset.zh = map.zh;
  title.textContent = map[language()];
  engine = createSearch(map.rows, algorithmSelect.value);
  state = engine.snapshot();
  stepNumber = 0;
  status.textContent = text('Ready. The frontier contains the start node.', '准备就绪。前沿中包含起点。');
  explanation.textContent = text('Choose Step to expand one node at a time, or Run to continue until the goal is reached.', '点击“下一步”逐个扩展节点，或点击“运行搜索”直到找到目标。');
  runButton.textContent = text('Run search', '运行搜索');
  stepButton.disabled = false;
  resetButton.disabled = false;
  render();
}

function updateLanguage() {
  const map = maps[mazeSelect.value];
  title.textContent = map[language()];
  runButton.textContent = interval ? text('Pause', '暂停') : text('Run search', '运行搜索');
  status.textContent = state.done
    ? state.reachable
      ? text(`${algorithmNames[state.algorithm]} found a route: cost ${state.cost}, ${state.path.length - 1} moves, ${state.expansionCount} expanded nodes.`, `${algorithmNames[state.algorithm]} 找到路线：总代价 ${state.cost}，${state.path.length - 1} 步，扩展 ${state.expansionCount} 个节点。`)
      : text(`${algorithmNames[state.algorithm]} exhausted the frontier; the goal is unreachable.`, `${algorithmNames[state.algorithm]} 已搜索完前沿节点，但目标无法到达。`)
    : interval
      ? text(`${algorithmNames[state.algorithm]} is running on ${map.en.toLowerCase()}.`, `正在使用 ${algorithmNames[state.algorithm]} 搜索${map.zh}地图。`)
      : text(`Ready to explore this ${map.en.toLowerCase()} map with ${algorithmNames[state.algorithm]}.`, `准备使用 ${algorithmNames[state.algorithm]} 搜索${map.zh}地图。`);
  render();
}

algorithmSelect.disabled = false;
mazeSelect.disabled = false;
stepButton.disabled = false;
runButton.disabled = false;
resetButton.disabled = false;
stopAndInit();
algorithmSelect.addEventListener('change', stopAndInit);
mazeSelect.addEventListener('change', stopAndInit);
stepButton.addEventListener('click', advance);
resetButton.addEventListener('click', stopAndInit);
runButton.addEventListener('click', () => {
  if (interval) {
    stopRun();
    runButton.textContent = text('Run search', '运行搜索');
    status.textContent = text('Search paused. Continue with Run or inspect one step at a time.', '搜索已暂停。可继续运行或逐步检查。');
    return;
  }
  if (state.done) stopAndInit();
  runButton.textContent = text('Pause', '暂停');
  status.setAttribute('aria-live', 'off');
  interval = setInterval(advance, 180);
});
new MutationObserver(updateLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
