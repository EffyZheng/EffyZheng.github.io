import { createMachine, machineOutput, runMachine, stepMachine, machineTransition } from './engine.mjs';

const input = document.querySelector('#binary-input');
const tapeView = document.querySelector('#tape-view');
const stateValue = document.querySelector('#state-value');
const outputValue = document.querySelector('#output-value');
const stepsValue = document.querySelector('#steps-value');
const status = document.querySelector('#machine-status');
const caption = document.querySelector('#head-caption');
let machine = createMachine(input.value);
let previousConfiguration = '';

function lang() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; }
function message(en, zh) { return lang() === 'zh' ? zh : en; }
function renderTape() {
  tapeView.replaceChildren();
  const nonBlank = [...machine.tape.keys()];
  const min = Math.min(-1, ...nonBlank, machine.head - 1);
  const max = Math.max(input.value.length, ...nonBlank, machine.head + 1);
  for (let position = min; position <= max; position += 1) {
    const cell = document.createElement('span');
    cell.className = `tape-cell${position === machine.head ? ' is-head' : ''}`;
    cell.textContent = machine.tape.get(position) ?? '□';
    if (position === machine.head) { cell.setAttribute('aria-current', 'true'); cell.setAttribute('aria-label', message(`Head at position ${position}, reads ${cell.textContent}`, `读写头位于位置 ${position}，读取 ${cell.textContent}`)); }
    tapeView.append(cell);
  }
  stateValue.textContent = `q${machine.state}`;
  outputValue.textContent = machineOutput(machine) || '□';
  stepsValue.textContent = String(machine.steps);
  caption.textContent = machine.halted
    ? message('The machine has halted.', '机器已停机。')
    : message(`Head reads ${machine.tape.get(machine.head) ?? 'blank'} at cell ${machine.head}.`, `读写头在第 ${machine.head} 格读取 ${machine.tape.get(machine.head) ?? '空白'}。`);
  document.querySelector('#step-machine').disabled = machine.halted;
  document.querySelector('#run-machine').disabled = machine.halted;
  if (machine.halted) status.textContent = machine.haltReason === 'accept' ? message(`Halted after ${machine.steps} steps. Output: ${machineOutput(machine)}.`, `运行 ${machine.steps} 步后停机。结果：${machineOutput(machine)}。`) : machine.haltReason;
  document.querySelector('#transition-current').textContent = previousConfiguration || message('Ready to read the first bit.', '准备读取首个比特。');
  tapeView.scrollLeft = Math.max(0, document.querySelector('.tape-cell.is-head')?.offsetLeft - tapeView.offsetLeft - tapeView.clientWidth / 2);
}

function advance() {
  if (machine.halted) return;
  previousConfiguration = machineTransition(machine);
  machine = stepMachine(machine);
  status.textContent = machine.halted ? '' : message(`Step ${machine.steps}: ${previousConfiguration}.`, `第 ${machine.steps} 步：${previousConfiguration}。`);
  renderTape();
}

document.querySelector('#binary-input').addEventListener('input', event => { event.currentTarget.setCustomValidity(''); });
document.querySelector('#reset-machine').disabled = false;
document.querySelector('#step-machine').disabled = false;
document.querySelector('#run-machine').disabled = false;
document.querySelector('#reset-machine').addEventListener('click', () => {
  if (!input.reportValidity()) return;
  try { machine = createMachine(input.value); previousConfiguration = ''; status.textContent = message('Ready. Step or run the machine.', '已就绪。可单步或运行机器。'); renderTape(); }
  catch (error) { input.setCustomValidity(error.message); input.reportValidity(); }
});
document.querySelector('#step-machine').addEventListener('click', advance);
document.querySelector('#run-machine').addEventListener('click', () => {
  const result = runMachine(machine, 100);
  previousConfiguration = result.lastTransition;
  machine = result.machine;
  status.textContent = result.limited ? message('Stopped at the 100-step safety limit. Step to continue.', '已达到 100 步安全上限。可单步继续。') : message(`Halted after ${machine.steps} steps.`, `运行 ${machine.steps} 步后停机。`);
  renderTape();
});
function updateLanguage() {
  if (machine.halted) status.textContent = machine.haltReason === 'accept' ? message(`Halted after ${machine.steps} steps. Output: ${machineOutput(machine)}.`, `运行 ${machine.steps} 步后停机。结果：${machineOutput(machine)}。`) : machine.haltReason;
  else status.textContent = message(machine.steps ? `Machine at step ${machine.steps}.` : 'Ready. Step or run the machine.', machine.steps ? `机器已运行 ${machine.steps} 步。` : '已就绪。可单步或运行机器。');
  renderTape();
}
new MutationObserver(updateLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
renderTape();
