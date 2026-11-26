import { BIT_COUNT, isSolved, makePuzzle, toBinary, toHex, toggleAt } from './engine.mjs';

const board = document.querySelector('#bit-board');
const binaryReadout = document.querySelector('#binary-readout');
const hexReadout = document.querySelector('#hex-readout');
const moveReadout = document.querySelector('#move-readout');
const status = document.querySelector('#game-status');
const controls = {
  new: document.querySelector('#new-puzzle'),
  reset: document.querySelector('#reset-puzzle'),
  undo: document.querySelector('#undo-move'),
};

let seed = randomSeed();
let initial = makePuzzle(seed);
let current = initial;
let moves = 0;
const history = [];
const isChinese = () => document.documentElement.lang.toLowerCase().startsWith('zh');

function randomSeed() {
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    globalThis.crypto.getRandomValues(value);
    return value[0];
  }
  return Math.floor(Math.random() * 0xffffffff);
}

function render() {
  const bits = toBinary(current);
  board.replaceChildren();
  for (let index = 0; index < BIT_COUNT; index += 1) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    const value = bits[index];
    button.type = 'button';
    button.className = 'bit-cell';
    button.dataset.index = String(index);
    button.textContent = value;
    button.setAttribute('aria-pressed', String(value === '1'));
    button.setAttribute('aria-label', isChinese()
      ? `第 ${index + 1} 位：${value}。翻转此位及环形两侧相邻位。`
      : `Bit ${index + 1}: ${value}. Toggle this bit and its two ring neighbors.`);
    button.addEventListener('click', () => play(index));
    item.append(button);
    board.append(item);
  }
  binaryReadout.textContent = bits;
  hexReadout.textContent = toHex(current);
  moveReadout.textContent = String(moves);
  controls.undo.disabled = history.length === 0;
  if (isSolved(current)) {
    status.textContent = isChinese()
      ? `用 ${moves} 步完成。再试一组图案。`
      : `Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}. Try another pattern.`;
    status.dataset.state = 'solved';
  } else {
    const litCount = bits.replaceAll('0', '').length;
    status.textContent = isChinese()
      ? `${litCount} 位为 1 · 选择一个位置翻转它的相邻位。`
      : `${litCount} bits on · choose a position to toggle its neighbors.`;
    status.dataset.state = 'playing';
  }
}

function play(index) {
  history.push(current);
  current = toggleAt(current, index);
  moves += 1;
  render();
  board.querySelector(`[data-index="${index}"]`)?.focus({ preventScroll: true });
}

function reset() {
  current = initial;
  moves = 0;
  history.length = 0;
  render();
  status.textContent = isChinese() ? '图案已重置。选择一位开始。' : 'Pattern reset. Choose a bit to start.';
}

function nextPuzzle() {
  seed = randomSeed();
  initial = makePuzzle(seed);
  current = initial;
  moves = 0;
  history.length = 0;
  render();
  status.textContent = isChinese() ? '新图案已生成，目标仍为 0x00。' : 'New pattern ready. The target is still 0x00.';
  board.querySelector('button')?.focus();
}

function undo() {
  if (!history.length) return;
  current = history.pop();
  moves = Math.max(0, moves - 1);
  render();
  status.textContent = isChinese() ? '已撤销上一步。' : 'Last move undone.';
  if (document.activeElement === document.body) {
    (controls.undo.disabled ? board.querySelector('[data-index="0"]') : controls.undo)?.focus({ preventScroll: true });
  }
}

board.addEventListener('keydown', (event) => {
  const button = event.target.closest('button[data-index]');
  if (!button) return;
  const index = Number(button.dataset.index);
  let next = null;
  if (event.key === 'ArrowRight') next = (index + 1) % BIT_COUNT;
  if (event.key === 'ArrowLeft') next = (index + BIT_COUNT - 1) % BIT_COUNT;
  if (next !== null) {
    event.preventDefault();
    board.querySelector(`[data-index="${next}"]`)?.focus();
  }
  if (/^[1-8]$/.test(event.key)) {
    event.preventDefault();
    play(Number(event.key) - 1);
  }
});

controls.new.addEventListener('click', nextPuzzle);
controls.reset.addEventListener('click', reset);
controls.undo.addEventListener('click', undo);

Object.values(controls).forEach((button) => { button.disabled = false; });
document.querySelector('.bit-nojs')?.setAttribute('hidden', '');
document.querySelector('.bit-static-board')?.setAttribute('hidden', '');
document.documentElement.classList.add('bit-game-ready');
new MutationObserver(() => render()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
render();
