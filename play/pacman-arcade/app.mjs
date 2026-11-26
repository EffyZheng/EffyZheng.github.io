import { createGame, DIRECTIONS, followPath, furthestReachablePellet, mapRows, movePlayer, searchToPellet, trainQLearning, valueIteration } from './engine.mjs';

const board = document.querySelector('#pacman-board');
const statusNode = document.querySelector('#pacman-status');
const mapSelect = document.querySelector('#map-select');
const ghostSelect = document.querySelector('#ghost-select');
const seedInput = document.querySelector('#scenario-seed');
const algoSelect = document.querySelector('#algorithm-select');
const labTools = document.querySelector('#lab-tools');
const searchReport = document.querySelector('#search-report');
const rlTools = document.querySelector('#rl-tools');
const rlAlgorithm = document.querySelector('#rl-algorithm');
const rlEpisodes = document.querySelector('#rl-episodes');
const rlReport = document.querySelector('#rl-report');
const episodeSetting = document.querySelector('#episode-setting');
const learningCurve = document.querySelector('#rl-curve');
const qValuesList = document.querySelector('#rl-q-values');
const modeButtons = [...document.querySelectorAll('[data-mode]')];
let state = createGame();
function loadBestScore(mapId) {
  try { const value = Number.parseInt(localStorage.getItem(`portfolio-pacman-best:${mapId}`) ?? '0', 10); return Number.isFinite(value) && value >= 0 ? value : 0; }
  catch { return 0; }
}
let bestScore = loadBestScore(state.mapId);
let mode = 'human';
let paused = false;
let autoTimer;
let searchTimer;
let searchResult;
let rlResult;
let revealed = 0;
let pathTimer;
let lastMessage = '';

function isZh() { return document.documentElement.lang.toLowerCase().startsWith('zh'); }
function copy(en, zh) { return isZh() ? zh : en; }
function setStatus(en, zh = en) { lastMessage = copy(en, zh); statusNode.textContent = lastMessage; }
function localizeEvent(message) {
  if (!isZh()) return message;
  if (message.includes('wall blocks')) return '前方有墙。';
  if (message.startsWith('Pellet')) return '吃到豆子 · +10';
  if (message.startsWith('Power pellet')) return '吃到能量豆 · +50';
  if (message.startsWith('Ghost caught')) return message.replace('Ghost caught', '吃掉幽灵').replace('·', '·');
  if (message.startsWith('Caught ·')) return `被幽灵抓到 · 剩余 ${state.lives} 条生命。`;
  if (message.startsWith('Caught by')) return '被幽灵抓到。游戏结束。';
  if (message.startsWith('All pellets')) return '所有豆子都已清除。你赢了。';
  if (message === 'The maze is yours.') return '迷宫由你探索。';
  if (message === 'No reachable pellet remains from this position.') return '当前位置没有可到达的豆子。';
  if (message === 'Direction selected.') return '方向已选择。';
  if (message === 'Autopilot is searching for reachable food.') return '自动驾驶正在搜索可达豆子。';
  return message;
}
function updateLearningEvidence() {
  learningCurve.querySelectorAll('polyline,text').forEach(node => node.remove());
  if (!rlResult) {
    learningCurve.setAttribute('aria-label', copy('Training curve appears here after Q-learning.', '运行 Q-learning 后显示训练曲线。'));
    const placeholder = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    placeholder.setAttribute('x', '22'); placeholder.setAttribute('y', '48');
    placeholder.textContent = copy('Run Q-learning to plot episode returns.', '运行 Q-learning 后显示各轮回报。');
    learningCurve.append(placeholder);
    const item = document.createElement('li'); item.textContent = copy('Run Q-learning to inspect action values.', '运行 Q-learning 以查看各动作价值。'); qValuesList.replaceChildren(item);
    return;
  }
  let series;
  if (rlResult.algorithm === 'q-learning') {
    const returns = rlResult.episodeReturns;
    const buckets = Math.min(60, returns.length);
    series = Array.from({ length: buckets }, (_, i) => {
      const start = Math.floor(i * returns.length / buckets), end = Math.max(start + 1, Math.floor((i + 1) * returns.length / buckets));
      const group = returns.slice(start, end);
      return group.reduce((sum, value) => sum + value, 0) / group.length;
    });
    learningCurve.setAttribute('aria-label', copy(`Q-learning episode returns over ${returns.length} training episodes.`, `Q-learning 在 ${returns.length} 轮训练中的各轮回报。`));
    const qAtStart = rlResult.q.get(rlResult.start) ?? [];
    qValuesList.replaceChildren(...DIRECTIONS.map((direction, index) => {
      const item = document.createElement('li');
      item.textContent = `${copy(({up:'Up',right:'Right',down:'Down',left:'Left'})[direction.name], ({up:'上',right:'右',down:'下',left:'左'})[direction.name])} · ${Number(qAtStart[index] ?? 0).toFixed(2)}`;
      return item;
    }));
  } else {
    series = rlResult.snapshots.map(snapshot => snapshot.values[rlResult.start]);
    learningCurve.setAttribute('aria-label', copy(`Value iteration convergence trace from ${series.length} sampled sweeps.`, `价值迭代收敛轨迹，共采样 ${series.length} 轮。`));
    const item = document.createElement('li');
    item.textContent = copy('Q-values are specific to Q-learning; this run displays state values and policy.', 'Q 值属于 Q-learning；本次运行显示状态价值与策略。');
    qValuesList.replaceChildren(item);
  }
  const min = Math.min(...series), max = Math.max(...series), span = Math.max(0.001, max - min);
  const points = series.map((value, index) => {
    const x = 22 + (series.length <= 1 ? 0 : index / (series.length - 1) * 384);
    const y = 78 - ((value - min) / span) * 62;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', points); line.setAttribute('fill', 'none'); line.setAttribute('stroke', '#d9ba67'); line.setAttribute('stroke-width', '2.5'); line.setAttribute('vector-effect', 'non-scaling-stroke');
  learningCurve.append(line);
}
function render() {
  const maze = state.maze;
  if (state.score > bestScore) {
    bestScore = state.score;
    try { localStorage.setItem(`portfolio-pacman-best:${state.mapId}`, String(bestScore)); } catch { /* The current run still works if browser storage is denied. */ }
  }
  const rlEntries = rlResult ? [...rlResult.values.values()] : [];
  const minRL = rlEntries.length ? Math.min(...rlEntries) : 0;
  const maxRL = rlEntries.length ? Math.max(...rlEntries) : 1;
  const route = new Set(searchResult?.path ?? []);
  const seen = new Set(searchResult?.expanded?.slice(0, revealed) ?? []);
  const frontier = new Set(searchResult?.trace?.[Math.max(0, revealed - 1)]?.frontier ?? []);
  board.style.setProperty('--cols', maze.width);
  board.replaceChildren();
  for (let r = 0; r < maze.height; r += 1) {
    for (let c = 0; c < maze.width; c += 1) {
      const index = r * maze.width + c, tile = maze.at(index);
      const cell = document.createElement('span'); cell.className = 'maze-cell'; cell.setAttribute('aria-hidden', 'true');
      if (tile === '#') cell.classList.add('wall');
      else {
        if (tile === '~') cell.classList.add('terrain');
        if (mode === 'learning' && rlResult?.values.has(index)) {
          const strength = maxRL === minRL ? 0.5 : (rlResult.values.get(index) - minRL) / (maxRL - minRL);
          cell.classList.add('rl-cell');
          cell.style.setProperty('--rl-signal', `${Math.round(strength * 100)}%`);
          if (index === rlResult.goal) cell.classList.add('rl-goal');
          const direction = rlResult.policy.get(index);
          if (direction && index !== state.player && !state.ghosts.some(ghost => ghost.index === index)) {
            const arrows = { up: '↑', right: '→', down: '↓', left: '←' };
            const marker = document.createElement('i'); marker.className = 'rl-policy'; marker.setAttribute('aria-hidden', 'true'); marker.textContent = arrows[direction]; cell.append(marker);
          }
        }
        if (route.has(index) && index !== state.player) cell.classList.add('path');
        else if (seen.has(index)) cell.classList.add('search-seen');
        else if (frontier.has(index)) cell.classList.add('search-frontier');
        if (state.pellets.has(index)) cell.classList.add(tile === 'o' ? 'power-pellet' : 'pellet');
      }
      if (index === state.player) {
        cell.classList.add('player-cell');
        const pac = document.createElement('i'); pac.className = `pacman-token face-${state.facing}`; cell.append(pac);
      }
      for (const ghost of state.ghosts.filter(g => g.index === index)) {
        const token = document.createElement('i'); token.className = `ghost-token${state.powerTurns > 0 ? ' frightened' : ''}`; token.dataset.ghost = String(ghost.id); cell.append(token);
      }
      board.append(cell);
    }
  }
  board.setAttribute('aria-label', copy(
    `${maze.width} by ${maze.height} maze. Pacman has ${state.lives} lives and score ${state.score}; ${state.pellets.size} pellets remain.`,
    `${maze.width} 列、${maze.height} 行迷宫。Pacman 剩余 ${state.lives} 条生命，得分 ${state.score}；还剩 ${state.pellets.size} 颗豆子。`
  ));
  document.querySelector('#pacman-score').textContent = String(state.score).padStart(3, '0');
  document.querySelector('#pacman-lives').textContent = `${'♥ '.repeat(state.lives)}${'· '.repeat(3-state.lives)}`.trim();
  document.querySelector('#pacman-pellets').textContent = String(state.pellets.size);
  document.querySelector('#pacman-best').textContent = String(bestScore);
  if (state.message !== lastMessage && !['ready'].includes(state.lastEvent)) { statusNode.textContent = localizeEvent(state.message); lastMessage = statusNode.textContent; }
  const finished = ['won', 'game-over'].includes(state.status);
  document.querySelector('#start-pacman').textContent = copy(state.status === 'ready' ? 'Start' : finished ? 'Play again' : 'Started', state.status === 'ready' ? '开始' : finished ? '再玩一次' : '已开始');
  document.querySelector('#start-pacman').disabled = state.status === 'playing' && !finished;
  document.querySelector('#pause-pacman').disabled = state.status !== 'playing';
  document.querySelector('#pause-pacman').textContent = copy(paused ? 'Resume' : 'Pause', paused ? '继续' : '暂停');
  for (const button of document.querySelectorAll('.dpad button')) button.disabled = finished || paused;
  modeButtons.forEach(button => { button.classList.toggle('is-selected', button.dataset.mode === mode); button.setAttribute('aria-pressed', String(button.dataset.mode === mode)); });
  labTools.hidden = mode !== 'lab';
  rlTools.hidden = mode !== 'learning';
  episodeSetting.hidden = rlAlgorithm.value !== 'q-learning';
  document.querySelector('#follow-route').disabled = !searchResult?.path?.length || searchResult.start !== state.player || finished || paused;
  document.querySelector('#step-route').disabled = !searchResult || revealed >= searchResult.expanded.length;
  if (searchResult) {
    const expansionCount = Math.min(revealed, searchResult.expanded.length);
    const current = searchResult.expanded[Math.max(0, expansionCount - 1)];
    searchReport.textContent = copy(
      `${searchResult.algorithm.toUpperCase()} · ${expansionCount}/${searchResult.expanded.length} expanded · frontier ${searchResult.trace[Math.max(0, expansionCount - 1)]?.frontier.length ?? 0} · route cost ${searchResult.cost ?? 'unreachable'}${current == null ? '' : ` · cell ${current}`}`,
      `${searchResult.algorithm.toUpperCase()} · 已扩展 ${expansionCount}/${searchResult.expanded.length} · 前沿 ${searchResult.trace[Math.max(0, expansionCount - 1)]?.frontier.length ?? 0} · 路线代价 ${searchResult.cost ?? '不可达'}${current == null ? '' : ` · 格子 ${current}`}`
    );
  }
  document.querySelector('#run-learning').textContent = copy(rlAlgorithm.value === 'q-learning' ? 'Train Q-learning' : 'Compute policy', rlAlgorithm.value === 'q-learning' ? '训练 Q-learning' : '计算策略');
  if (rlResult) {
    if (rlResult.algorithm === 'value-iteration') {
      rlReport.textContent = copy(
        `Value iteration ${rlResult.converged ? 'converged' : 'reached its iteration cap'} after ${rlResult.iterations} sweeps · V(start) ${rlResult.values.get(rlResult.start).toFixed(2)} · goal cell ${rlResult.goal}.`,
        `价值迭代${rlResult.converged ? '已收敛' : '达到迭代上限'}，共 ${rlResult.iterations} 轮 · 起点价值 ${rlResult.values.get(rlResult.start).toFixed(2)} · 目标格 ${rlResult.goal}。`
      );
    } else {
      rlReport.textContent = copy(
        `Q-learning · ${rlResult.episodes} episodes · recent random-start success ${(rlResult.successRate * 100).toFixed(0)}% · greedy evaluation from the current player position ${rlResult.evaluation.reached ? `reached the goal in ${rlResult.evaluation.steps} steps` : 'did not reach the goal'}.`,
        `Q-learning · ${rlResult.episodes} 轮 · 最近随机起点回合成功率 ${(rlResult.successRate * 100).toFixed(0)}% · 从当前玩家位置进行贪心策略评估，${rlResult.evaluation.reached ? `用 ${rlResult.evaluation.steps} 步到达目标` : '未能到达目标'}。`
      );
    }
  }
  updateLearningEvidence();
}
function stopTimers() { clearTimeout(autoTimer); clearTimeout(pathTimer); clearInterval(searchTimer); autoTimer = pathTimer = searchTimer = undefined; }
function resetGame() {
  stopTimers(); paused = false; searchResult = null; rlResult = null; revealed = 0;
  const configuredSeed = Number.parseInt(seedInput.value, 10);
  state = createGame({ map: mapSelect.value, ghostMode: ghostSelect.value, seed: Number.isInteger(configuredSeed) && configuredSeed >= 0 ? configuredSeed : 2026 });
  bestScore = loadBestScore(state.mapId);
  setStatus('Use arrow keys or the direction buttons to move. Eat the dots and avoid the ghosts.', '使用方向键或方向按钮移动。吃掉豆子并躲避幽灵。');
  render();
}
function begin() { if (['won','game-over'].includes(state.status)) resetGame(); state = { ...state, status: 'playing', message: 'The maze is yours.', lastEvent: 'playing' }; paused = false; render(); if (mode === 'autopilot') startAutopilot(); }
function setMode(nextMode) { stopTimers(); mode = nextMode; searchResult = null; rlResult = null; revealed = 0; if (mode === 'autopilot' && state.status === 'playing' && !paused) startAutopilot(); render(); }
function step(direction) {
  if (paused || ['won','game-over'].includes(state.status)) return;
  state = movePlayer(state, direction); render();
  if (state.status === 'won' || state.status === 'game-over') stopTimers();
}
function startAutopilot() {
  stopTimers();
  function next() {
    if (paused || state.status !== 'playing' || mode !== 'autopilot') return;
    const result = searchToPellet(state, 'astar');
    if (result.path.length < 2) {
      if (state.pellets.size === 0) state = { ...state, status: 'won', message: 'All pellets cleared. You win.', lastEvent: 'won' };
      else state = { ...state, message: 'No reachable pellet remains from this position.', lastEvent: 'unreachable' };
      render(); return;
    }
    const a = result.path[0], b = result.path[1], dr = Math.floor(b/state.maze.width)-Math.floor(a/state.maze.width), dc = (b%state.maze.width)-(a%state.maze.width);
    const direction = dr < 0 ? 'up' : dr > 0 ? 'down' : dc < 0 ? 'left' : 'right';
    state = movePlayer(state, direction); render();
    if (state.status === 'playing' && mode === 'autopilot' && !paused) autoTimer = setTimeout(next, 300);
  }
  next();
}
function plan() {
  stopTimers(); searchResult = searchToPellet(state, algoSelect.value); revealed = 0; render();
  if (!searchResult.path.length) { searchReport.textContent = copy('No reachable pellet remains.', '没有可到达的豆子。'); return; }
  searchReport.textContent = copy(`${searchResult.algorithm.toUpperCase()} found a ${searchResult.path.length - 1}-move route · cost ${searchResult.cost} · ${searchResult.expanded.length} nodes expanded. Reveal the trace or follow the route.`, `${searchResult.algorithm.toUpperCase()} 找到 ${searchResult.path.length - 1} 步路线 · 代价 ${searchResult.cost} · 扩展 ${searchResult.expanded.length} 个节点。可逐步查看或沿路线前进。`);
}
function revealStep() { if (!searchResult) plan(); if (searchResult && revealed < searchResult.expanded.length) { revealed += 1; render(); } }
function runSearch() {
  if (!searchResult || searchResult.start !== state.player) plan();
  if (!searchResult) return;
  clearInterval(searchTimer);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { revealed = searchResult.expanded.length; render(); return; }
  const delay = 110;
  searchTimer = setInterval(() => { if (revealed >= searchResult.expanded.length) { clearInterval(searchTimer); searchTimer=undefined; return; } revealed += 1; render(); }, delay);
}
function runLearning() {
  const target = furthestReachablePellet(state);
  if (target === null) { rlResult = null; rlReport.textContent = copy('No reachable pellet can serve as a goal.', '没有可达豆子可作为目标。'); render(); return; }
  if (rlAlgorithm.value === 'q-learning') {
    const episodes = Math.min(1200, Math.max(50, Number.parseInt(rlEpisodes.value, 10) || 800));
    const configuredSeed = Number.parseInt(seedInput.value, 10);
    rlResult = trainQLearning(state.maze, state.player, target, { episodes, seed: Number.isInteger(configuredSeed) && configuredSeed >= 0 ? configuredSeed : 2026 });
  } else rlResult = valueIteration(state.maze, state.player, target);
  render();
}
function followPlan() {
  if (!searchResult || searchResult.start !== state.player) { plan(); return; }
  if (state.status === 'ready') begin();
  const directions = searchResult.path.slice(1).map((next,i) => {
    const from=searchResult.path[i],dr=Math.floor(next/state.maze.width)-Math.floor(from/state.maze.width),dc=next%state.maze.width-from%state.maze.width;
    return dr<0?'up':dr>0?'down':dc<0?'left':'right';
  });
  let i=0; stopTimers();
  function next(){if(i>=directions.length||paused||state.status!=='playing'){render();return;}state=movePlayer(state,directions[i++]);render();if(state.status==='playing'&&state.lastEvent!=='caught')pathTimer=setTimeout(next,230);}
  next();
}

for (const button of modeButtons) button.disabled = false;
for (const control of [mapSelect,ghostSelect,seedInput,algoSelect,rlAlgorithm,rlEpisodes,...document.querySelectorAll('.dpad button'),...document.querySelectorAll('.pacman-action-row button'),...document.querySelectorAll('.lab-actions button')]) control.disabled = false;
for (const button of document.querySelectorAll('.dpad button')) button.addEventListener('click', () => step(button.dataset.dir));
modeButtons.forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode)));
mapSelect.addEventListener('change', resetGame); ghostSelect.addEventListener('change', resetGame); seedInput.addEventListener('change', resetGame);
document.querySelector('#start-pacman').addEventListener('click', begin);
document.querySelector('#reset-pacman').addEventListener('click', resetGame);
document.querySelector('#pause-pacman').addEventListener('click', () => { paused = !paused; if (paused) stopTimers(); else if (mode === 'autopilot') startAutopilot(); render(); });
document.querySelector('#plan-route').addEventListener('click', plan);
document.querySelector('#step-route').addEventListener('click', revealStep);
document.querySelector('#plan-route').addEventListener('click', runSearch);
document.querySelector('#follow-route').addEventListener('click', followPlan);
document.querySelector('#run-learning').addEventListener('click', runLearning);
document.querySelector('#reset-learning').addEventListener('click', () => { rlResult = null; render(); });
rlAlgorithm.addEventListener('change', render);
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target=event.target;
  if (target instanceof HTMLSelectElement || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
  const key=event.key.toLowerCase();
  const dirs={arrowup:'up',w:'up',arrowright:'right',d:'right',arrowdown:'down',s:'down',arrowleft:'left',a:'left'};
  if (dirs[key]) { event.preventDefault(); step(dirs[key]); }
  else if (key==='p' && state.status==='playing') { paused=!paused; if(paused)stopTimers();else if(mode==='autopilot')startAutopilot();render(); }
  else if (key==='enter' && target.tagName!=='BUTTON' && ['won','game-over'].includes(state.status)) begin();
});
new MutationObserver(() => render()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
statusNode.removeAttribute('data-en');statusNode.removeAttribute('data-zh');
resetGame();
