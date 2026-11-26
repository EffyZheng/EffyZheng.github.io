import { createGame, fire, formatByte, laneCenter, movePlayer, pauseGame, startGame, targetLabel, tick, toggleBit, WORLD } from './engine.mjs';

const canvas = document.querySelector('#arcade-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const bits = document.querySelector('#byte-switches');
const status = document.querySelector('#arcade-status');
const modeSelect = document.querySelector('#mode-select');
const difficultySelect = document.querySelector('#difficulty-select');
const startButton = document.querySelector('#start-button');
const pauseButton = document.querySelector('#pause-button');
const restartButton = document.querySelector('#restart-button');
const soundButton = document.querySelector('#sound-button');
const fireButton = document.querySelector('#fire-button');
const laneReadout = document.querySelector('#lane-value');
let seed = secureSeed();
let state = createGame({ seed });
let raf = 0;
let lastFrame = 0;
let soundEnabled = false;
let audioContext;
let lastAnnounced = '';

function secureSeed() {
  if (globalThis.crypto?.getRandomValues) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }
  return Math.floor(Math.random() * 0xffffffff);
}
function zh() { return document.documentElement.lang.toLowerCase().startsWith('zh'); }
function setStatus(en, cn = en) { const message = zh() ? cn : en; status.textContent = message; lastAnnounced = message; }
function localizeMessage(message) {
  if (!zh()) return message;
  if (message === 'Targets inbound.') return '目标来袭。';
  if (message === 'Game paused.') return '游戏已暂停。';
  if (message.startsWith('Fired ')) { const m = message.match(/(0x[0-9A-F]{2}).*lane (\d+)/); return m ? `从第 ${m[2]} 通道发射 ${m[1]}。` : '已发射。'; }
  if (message.startsWith('Direct hit')) { const m = message.match(/(0x[0-9A-F]{2}).*×(\d)/); return m ? `命中 · ${m[1]} · ×${m[2]}` : '命中目标。'; }
  if (message.startsWith('Code mismatch')) { const m = message.match(/target (0x[0-9A-F]{2}).*shot (0x[0-9A-F]{2})/); return m ? `编码不匹配 · 目标 ${m[1]} · 发射 ${m[2]}` : '编码不匹配。'; }
  if (message.startsWith('Target escaped')) { const m = message.match(/(\d+) life/); return m ? `目标逃脱 · 剩余 ${m[1]} 条生命。` : '目标逃脱。'; }
  if (message.startsWith('Game over')) return '游戏结束 · 重新开始一局。';
  return message;
}
function configure() {
  if (state.started && !state.over) return;
  state = createGame({ seed, mode: modeSelect.value, difficulty: difficultySelect.value });
  render(); draw();
}
function makeBitControls() {
  bits.replaceChildren();
  for (let i = 0; i < 8; i += 1) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.bit = String(i); button.disabled = true;
    button.addEventListener('click', () => { state = toggleBit(state, i); render(); draw(); });
    li.append(button); bits.append(li);
  }
}
function render() {
  const code = formatByte(state.byte);
  for (const button of bits.querySelectorAll('button')) {
    const i = Number(button.dataset.bit); const value = code.binary[i];
    button.textContent = value;
    button.disabled = false;
    button.setAttribute('aria-pressed', String(value === '1'));
    button.setAttribute('aria-label', zh() ? `第 ${i + 1} 位，${value}，切换此位` : `Bit ${i + 1}, ${value}, toggle bit`);
  }
  document.querySelector('#byte-binary').textContent = code.binary;
  document.querySelector('#byte-hex').textContent = code.hex;
  document.querySelector('#score-value').textContent = String(state.score).padStart(4, '0');
  document.querySelector('#lives-value').textContent = `${'♥ '.repeat(state.lives)}${'· '.repeat(3 - state.lives)}`.trim();
  document.querySelector('#combo-value').textContent = state.combo ? `×${Math.min(4, 1 + Math.floor(state.combo / 3))} · ${state.combo}` : '—';
  document.querySelector('#wave-value').textContent = String(state.wave).padStart(2, '0');
  laneReadout.textContent = `${state.playerLane + 1} / 8`;
  pauseButton.disabled = !state.started || state.over;
  pauseButton.textContent = zh() ? (state.paused ? '继续' : '暂停') : (state.paused ? 'Resume' : 'Pause');
  pauseButton.dataset.en = state.paused ? 'Resume' : 'Pause';
  pauseButton.dataset.zh = state.paused ? '继续' : '暂停';
  startButton.disabled = state.started && !state.over;
  startButton.textContent = zh() ? (state.started && !state.over ? '游戏进行中' : '开始游戏') : (state.started && !state.over ? 'In progress' : 'Start run');
  modeSelect.disabled = state.started && !state.over;
  difficultySelect.disabled = modeSelect.disabled;
  const translated = localizeMessage(state.message);
  if (translated !== lastAnnounced) { status.textContent = translated; lastAnnounced = translated; }
  canvas.setAttribute('aria-label', zh() ? '八条通道中下落的二进制与十六进制目标' : 'Falling binary and hexadecimal targets in eight lanes');
  document.querySelector('.arcade-config').setAttribute('aria-label', zh() ? '游戏设置' : 'Game settings');
  document.querySelector('.arcade-scorebar').setAttribute('aria-label', zh() ? '本局统计' : 'Run statistics');
  document.querySelector('#byte-switches').setAttribute('aria-label', zh() ? '八位字节控制' : 'Eight-bit byte controls');
  document.querySelector('#target-summary').setAttribute('aria-label', zh() ? '当前目标数值' : 'Active target values');
  document.querySelector('#move-left').setAttribute('aria-label', zh() ? '向左移动' : 'Move left');
  document.querySelector('#move-right').setAttribute('aria-label', zh() ? '向右移动' : 'Move right');
  const targetSummary = document.querySelector('#target-summary');
  targetSummary.replaceChildren(...state.enemies.map(enemy => { const item = document.createElement('li'); const byte = formatByte(enemy.byte); item.textContent = zh() ? `第 ${enemy.lane + 1} 通道，${enemy.displayMode === 'binary' ? byte.binary : byte.hex}` : `Lane ${enemy.lane + 1}, ${enemy.displayMode === 'binary' ? byte.binary : byte.hex}`; return item; }));
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.width * WORLD.height / WORLD.width * dpr);
  ctx.setTransform(canvas.width / WORLD.width, 0, 0, canvas.height / WORLD.height, 0, 0);
  draw();
}
function roundRect(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + radius, y); ctx.lineTo(x + w - radius, y); ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius); ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h); ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius); ctx.arcTo(x, y, x + radius, y, radius); ctx.closePath();
}
function draw() {
  if (!ctx) return;
  const w = WORLD.width, h = WORLD.height;
  const bg = ctx.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#18221e'); bg.addColorStop(1, '#0f1714');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  const left = 66, right = w - 66, top = 26, bottom = h - 27, laneW = (right - left) / 8;
  ctx.strokeStyle = 'rgba(211,226,210,.10)'; ctx.lineWidth = 1;
  for (let i = 0; i <= 8; i += 1) { const x = left + laneW * i; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke(); }
  for (let i = 0; i < 8; i += 1) {
    const cx = left + laneW * (i + .5);
    ctx.fillStyle = i === state.playerLane ? 'rgba(161,194,142,.13)' : 'rgba(161,194,142,.035)';
    ctx.fillRect(left + laneW * i + 1, top, laneW - 2, bottom - top);
    ctx.fillStyle = 'rgba(216,225,207,.40)'; ctx.font = '11px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText(String(i + 1).padStart(2, '0'), cx, h - 9);
  }
  ctx.strokeStyle = 'rgba(196,210,194,.22)'; ctx.setLineDash([4, 8]); ctx.beginPath(); ctx.moveTo(left, WORLD.playerY - 38); ctx.lineTo(right, WORLD.playerY - 38); ctx.stroke(); ctx.setLineDash([]);

  if (!state.started) {
    drawTarget({ lane: 4, byte: 0xa7, displayMode: 'hex', y: 166, x: laneCenter(4) }, true);
    ctx.textAlign = 'center'; ctx.fillStyle = '#d3ddcf'; ctx.font = '500 15px ui-sans-serif, sans-serif';
    ctx.fillText(zh() ? '读数 · 匹配 · 发射' : 'READ · MATCH · FIRE', w / 2, 263);
    ctx.fillStyle = 'rgba(211,221,207,.64)'; ctx.font = '12px ui-sans-serif, sans-serif'; ctx.fillText(zh() ? '按开始游戏进入第一波' : 'Start a run to begin the first wave', w / 2, 288);
  }
  for (const enemy of state.enemies) drawTarget(enemy, false);
  for (const bullet of state.bullets) {
    const x = laneCenter(bullet.lane); ctx.strokeStyle = '#e8f0d8'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, bullet.y + 13); ctx.lineTo(x, bullet.y - 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,235,169,.42)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x, bullet.y + 10); ctx.lineTo(x, bullet.y - 8); ctx.stroke();
  }
  for (const effect of state.effects) drawEffect(effect);
  drawShip(laneCenter(state.playerLane), WORLD.playerY, state.over);
  if (state.paused || state.over) {
    ctx.fillStyle = 'rgba(8,14,12,.70)'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#eef0dc'; ctx.textAlign = 'center'; ctx.font = '600 34px ui-sans-serif, sans-serif';
    ctx.fillText(state.over ? (zh() ? '本局结束' : 'Run over') : (zh() ? '已暂停' : 'Paused'), w / 2, h / 2 - 4);
    ctx.font = '14px ui-sans-serif, sans-serif'; ctx.fillStyle = 'rgba(238,240,220,.72)'; ctx.fillText(state.over ? (zh() ? '重新开始，再试一次' : 'Restart for another run') : (zh() ? '按 P 或继续按钮恢复' : 'Press P or Resume to continue'), w / 2, h / 2 + 25);
  }
}
function drawTarget(enemy, sample) {
  const x = laneCenter(enemy.lane), y = enemy.y;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = sample ? 'rgba(174,202,151,.14)' : 'rgba(174,202,151,.12)';
  ctx.strokeStyle = sample ? '#d8e9be' : '#bbd29e'; ctx.lineWidth = 1.5;
  roundRect(-39, -25, 78, 50, 9); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(205,222,185,.28)'; ctx.beginPath(); ctx.moveTo(-30, -17); ctx.lineTo(30, -17); ctx.stroke();
  ctx.fillStyle = '#f0f1dd'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = sample ? '0xA7' : targetLabel(enemy);
  ctx.font = label.length > 6 ? '600 12px ui-monospace, monospace' : '600 16px ui-monospace, monospace'; ctx.fillText(label, 0, 2);
  ctx.fillStyle = 'rgba(195,213,180,.66)'; ctx.font = '9px ui-monospace, monospace'; ctx.fillText(enemy.displayMode === 'binary' ? 'BYTE' : 'HEX', 0, 18);
  ctx.restore();
}
function drawShip(x, y, disabled) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = disabled ? '#778276' : '#c7dda9'; ctx.strokeStyle = '#edf0d9'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(15, 10); ctx.lineTo(6, 7); ctx.lineTo(0, 13); ctx.lineTo(-6, 7); ctx.lineTo(-15, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(183,215,150,.20)'; ctx.beginPath(); ctx.ellipse(0, 7, 24, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}
function drawEffect(effect) {
  const x = laneCenter(effect.lane), y = effect.y;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    ctx.fillStyle = effect.kind === 'hit' ? '#dce9c9' : '#e7aa7e'; ctx.textAlign = 'center'; ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillText(effect.kind === 'hit' ? 'HIT' : effect.kind === 'miss' ? 'ESCAPED' : 'NO MATCH', x, y - 14); return;
  }
  const t = effect.age / 460;
  if (effect.kind === 'hit') {
    const radius = 8 + t * 28, alpha = 1 - t;
    ctx.strokeStyle = `rgba(221,239,187,${alpha})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 5; i += 1) { const a = i * Math.PI * 2 / 5 + effect.id * .37; const r = radius * .8; ctx.fillStyle = `rgba(223,233,198,${alpha})`; ctx.fillRect(x + Math.cos(a) * r - 1, y + Math.sin(a) * r - 1, 2, 2); }
  } else {
    ctx.fillStyle = `rgba(231,170,126,${1 - t})`; ctx.font = '600 11px ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.fillText(effect.kind === 'miss' ? 'ESCAPED' : 'NO MATCH', x, y - t * 26);
  }
}

function schedule() {
  if (raf || !state.started || state.paused || state.over) return;
  lastFrame = performance.now(); raf = requestAnimationFrame(frame);
}
function frame(now) {
  raf = 0; const dt = Math.max(0, Math.min(50, now - lastFrame)); lastFrame = now;
  const oldScore = state.score, oldLives = state.lives, oldCombo = state.combo, oldEnemies = state.enemies.length;
  state = tick(state, dt);
  if (state.score !== oldScore || state.lives !== oldLives || state.combo !== oldCombo || state.enemies.length !== oldEnemies) {
    render();
    if (state.score > oldScore) playSound(660, .10);
    else if (state.lives < oldLives) playSound(150, .16);
  }
  draw();
  if (state.started && !state.paused && !state.over) schedule();
}
function start() {
  state = createGame({ seed: secureSeed(), mode: modeSelect.value, difficulty: difficultySelect.value });
  state = startGame(state); render(); draw(); schedule();
  setStatus('Targets inbound. Set the byte and protect your lives.', '目标来袭。设置字节并守住生命值。');
}
function togglePause() { state = pauseGame(state); render(); draw(); if (state.paused) { cancelAnimationFrame(raf); raf = 0; } else schedule(); }
function fireShot() { if (!state.started) { setStatus('Start a run before firing.', '开始游戏后才能开火。'); return; } const prev = state.nextId; state = fire(state); render(); draw(); if (state.nextId !== prev) playSound(320, .045); }
function playSound(freq, duration) {
  if (!soundEnabled) return;
  try {
    audioContext ||= new AudioContext(); if (audioContext.state === 'suspended') audioContext.resume();
    const osc = audioContext.createOscillator(), gain = audioContext.createGain(); osc.type = 'sine'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(.045, audioContext.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    osc.connect(gain).connect(audioContext.destination); osc.start(); osc.stop(audioContext.currentTime + duration);
  } catch { soundEnabled = false; soundButton.setAttribute('aria-pressed', 'false'); }
}
function restart() { start(); setStatus('Fresh run started.', '新的一局已开始。'); }

status.removeAttribute('data-en'); status.removeAttribute('data-zh');
makeBitControls();
for (const control of [startButton, restartButton, soundButton, modeSelect, difficultySelect, fireButton, document.querySelector('#move-left'), document.querySelector('#move-right')]) control.disabled = false;
startButton.addEventListener('click', start);
restartButton.addEventListener('click', restart);
pauseButton.addEventListener('click', togglePause);
fireButton.addEventListener('click', fireShot);
document.querySelector('#move-left').addEventListener('click', () => { state = movePlayer(state, -1); render(); draw(); });
document.querySelector('#move-right').addEventListener('click', () => { state = movePlayer(state, 1); render(); draw(); });
modeSelect.addEventListener('change', configure); difficultySelect.addEventListener('change', configure);
soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled; soundButton.setAttribute('aria-pressed', String(soundEnabled));
  soundButton.textContent = zh() ? (soundEnabled ? '音效开启' : '音效关闭') : (soundEnabled ? 'Sound on' : 'Sound off');
  soundButton.dataset.en = soundEnabled ? 'Sound on' : 'Sound off'; soundButton.dataset.zh = soundEnabled ? '音效开启' : '音效关闭';
  if (soundEnabled) playSound(440, .08);
});
canvas.addEventListener('click', event => {
  const rect = canvas.getBoundingClientRect(); const x = (event.clientX - rect.left) / rect.width * WORLD.width;
  const lane = Math.max(0, Math.min(7, Math.floor((x - 66) / ((WORLD.width - 132) / 8))));
  state = { ...state, playerLane: lane }; render(); draw();
});
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const target = event.target;
  if (target instanceof HTMLSelectElement || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
  if (/^[1-8]$/.test(event.key)) { state = toggleBit(state, Number(event.key) - 1); render(); draw(); return; }
  if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') { event.preventDefault(); state = movePlayer(state, -1); render(); draw(); }
  else if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') { event.preventDefault(); state = movePlayer(state, 1); render(); draw(); }
  else if ((event.code === 'Space' || event.key === ' ') && !(target instanceof HTMLButtonElement)) { event.preventDefault(); fireShot(); }
  else if (event.key.toLowerCase() === 'p') { togglePause(); }
  else if (event.key === 'Enter' && !(target instanceof HTMLButtonElement) && !(target instanceof HTMLAnchorElement) && (!state.started || state.over)) start();
});
new MutationObserver(() => { render(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
new ResizeObserver(resizeCanvas).observe(canvas);
render(); resizeCanvas();
