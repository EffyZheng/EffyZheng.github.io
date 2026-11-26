import { createSimulation, parseWorld } from './simulation.mjs';

const maps = {
  terra: {
    en: 'Terra · Broken ridge', zh: 'Terra · 断裂山脊',
    rows: ['..M...~..', '.#.....L.', '..~......', '...#..C..', '.#.......', '.........'],
  },
  mare: {
    en: 'Mare · Shallow basin', zh: 'Mare · 浅盆地',
    rows: ['..~......', '.L....#..', '.....~...', '..#..M...', '....C....', '.........'],
  },
  umbra: {
    en: 'Umbra · Crater field', zh: 'Umbra · 陨坑地带',
    rows: ['....C....', '.#...~...', '.........', '..M....#.', '~.....L..', '.........'],
  },
};
const featureNames = {
  M: { en: 'Mountain', zh: '山脉' },
  L: { en: 'Lake', zh: '湖泊' },
  C: { en: 'Crater', zh: '陨石坑' },
};
const worldSelect = document.querySelector('#world-select');
const grid = document.querySelector('#geo-map');
const status = document.querySelector('#geo-status');
const positionValue = document.querySelector('#position-value');
const energyValue = document.querySelector('#energy-value');
const visitedValue = document.querySelector('#visited-value');
const featuresValue = document.querySelector('#features-value');
const featureList = document.querySelector('#feature-list');
const worldTitle = document.querySelector('#world-title');
let simulation;
let world;
let state;
let notice = { kind: 'ready' };

function lang() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; }
function msg(en, zh) { return lang() === 'zh' ? zh : en; }

function noticeText() {
  if (notice.kind === 'reset') return msg('Mission reset. Rover returned to the launch point.', '任务已重置。探测车已返回起点。');
  if (notice.kind === 'blocked') return msg(`Water blocks the route at ${notice.key}. The rover stays in place.`, `水域阻挡了 ${notice.key} 处的路线，探测车保持原位。`);
  if (notice.kind === 'moved') return msg(
    `Moved ${notice.direction} to ${notice.key}. Energy +${notice.cost}.${notice.landmark ? ` New landmark: ${notice.landmark.en}.` : ''}`,
    `向${{ north: '北', east: '东', south: '南', west: '西' }[notice.direction]}移动至 ${notice.key}。能量 +${notice.cost}。${notice.landmark ? ` 新发现：${notice.landmark.zh}。` : ''}`,
  );
  return msg('Mission ready. Select a direction to begin the survey.', '任务已就绪。选择方向开始探索。');
}

function render() {
  const { width, height } = simulation.world;
  const route = new Set(state.route);
  const visited = new Set(state.visited);
  const discovered = new Set(state.discovered);
  grid.style.setProperty('--world-cols', width);
  grid.replaceChildren();
  for (let row = 0; row < height; row += 1) {
    for (let col = 0; col < width; col += 1) {
      const tile = world.rows[row][col];
      const key = `${row},${col}`;
      const cell = document.createElement('span');
      const names = { '.': 'plain', '~': 'rough', '#': 'water', M: 'feature mountain', L: 'feature lake', C: 'feature crater' };
      const classList = ['geo-tile', ...names[tile].split(' ')];
      if (visited.has(key)) classList.push('visited');
      if (route.has(key)) classList.push('route');
      if (discovered.has(key) && featureNames[tile]) classList.push('discovered');
      if (state.position.row === row && state.position.col === col) classList.push('rover');
      cell.className = classList.join(' ');
      cell.textContent = state.position.row === row && state.position.col === col ? 'R' : tile === '#' ? '' : tile === '.' ? '·' : tile;
      cell.setAttribute('aria-hidden', 'true');
      grid.append(cell);
    }
  }
  const total = [...world.rows.join('')].filter(character => featureNames[character]).length;
  positionValue.textContent = `${state.position.row}, ${state.position.col}`;
  energyValue.textContent = String(state.energy);
  visitedValue.textContent = String(state.visited.length);
  featuresValue.textContent = `${state.discovered.length} / ${total}`;
  grid.setAttribute('aria-label', msg(
    `Rover map. Position ${state.position.row}, ${state.position.col}. ${state.moves} moves, ${state.energy} energy used, ${state.visited.length} cells visited, ${state.discovered.length} of ${total} landmarks found. Arrow keys move the rover; edges wrap around.`,
    `探测车地图。当前位置 ${state.position.row}, ${state.position.col}。已移动 ${state.moves} 步，消耗 ${state.energy} 点能量，访问 ${state.visited.length} 格，发现 ${state.discovered.length}/${total} 个地貌。使用方向键移动，地图边缘会环绕。`,
  ));
  const found = state.discovered.map(key => {
    const [row, col] = key.split(',').map(Number);
    return featureNames[world.rows[row][col]][lang()];
  });
  featureList.textContent = found.length
    ? msg(`Recorded landmarks: ${found.join(', ')}.`, `已记录地貌：${found.join('、')}。`)
    : msg('No landmarks recorded yet.', '尚未记录地貌。');
  status.textContent = noticeText();
}

function resetMission(reset = false) {
  world = maps[worldSelect.value];
  simulation = createSimulation(world.rows, { row: 2, col: 4 });
  state = simulation.snapshot();
  const title = world[lang()];
  worldTitle.dataset.en = world.en;
  worldTitle.dataset.zh = world.zh;
  worldTitle.textContent = title;
  notice = { kind: reset ? 'reset' : 'ready' };
  render();
}

function move(direction) {
  const before = state;
  state = simulation.move(direction);
  const key = `${state.position.row},${state.position.col}`;
  const tile = world.rows[state.position.row][state.position.col];
  if (state.blocked > before.blocked) {
    notice = { kind: 'blocked', key };
  } else {
    const destination = featureNames[tile]?.[lang()];
    const newlyFound = destination && !before.discovered.includes(key);
    notice = { kind: 'moved', direction, key, cost: tile === '~' ? 3 : 1, landmark: newlyFound ? featureNames[tile] : undefined };
  }
  render();
}

function updateLanguage() {
  const title = maps[worldSelect.value];
  document.querySelector('.geo-compass').setAttribute('aria-label', msg('Rover movement controls', '探测车方向控制'));
  for (const option of worldSelect.options) {
    const label = option.dataset[lang() === 'zh' ? 'zh' : 'en'];
    if (label) option.textContent = label;
  }
  worldTitle.textContent = title[lang()];
  render();
}

for (const control of document.querySelectorAll('[data-direction]')) {
  control.disabled = false;
  control.addEventListener('click', () => move(control.dataset.direction));
}
worldSelect.disabled = false;
document.querySelector('#reset-mission').disabled = false;
worldSelect.addEventListener('change', () => resetMission());
document.querySelector('#reset-mission').addEventListener('click', () => resetMission(true));
grid.addEventListener('keydown', event => {
  const direction = { ArrowUp: 'north', ArrowRight: 'east', ArrowDown: 'south', ArrowLeft: 'west' }[event.key];
  if (!direction) return;
  event.preventDefault();
  move(direction);
});
resetMission();
updateLanguage();
new MutationObserver(updateLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
