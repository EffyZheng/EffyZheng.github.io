import { solveModel } from './solver.mjs';

const example = `var sun in 1..4;\nvar moon in 1..4;\nconstraint sun + moon = 5;\nconstraint sun != moon;\nsolve satisfy;`;
const input = document.querySelector('#model-input');
const status = document.querySelector('#solver-status');
const wrap = document.querySelector('#solutions-wrap');
const heading = document.querySelector('#results-title');
const nodeCount = document.querySelector('#node-count');
const prunedCount = document.querySelector('#pruned-count');
const solutionCount = document.querySelector('#solution-count');
const traceCount = document.querySelector('#trace-count');
const traceRange = document.querySelector('#trace-range');
const traceCurrent = document.querySelector('#trace-current');
const traceContext = document.querySelector('#trace-context');
const traceCapNote = document.querySelector('#trace-cap-note');
const tracePrevious = document.querySelector('#trace-previous');
const traceNext = document.querySelector('#trace-next');
let result = null;
let errorMessage = '';
let traceIndex = 0;

function lang() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; }
function msg(en, zh) { return lang() === 'zh' ? zh : en; }

function assignmentText(assignment) {
  const entries = Object.entries(assignment);
  return entries.length ? entries.map(([name, value]) => `${name} = ${value}`).join(', ') : msg('no assignments yet', '尚无赋值');
}

function describeTraceEvent(event) {
  const partial = assignmentText(event.assignment);
  if (event.kind === 'visit') return msg(`Visit node ${event.node} at depth ${event.depth}; ${partial}.`, `访问节点 ${event.node}（深度 ${event.depth}）；${partial}。`);
  if (event.kind === 'prune') return msg(`Prune node ${event.node}: line ${event.line} has interval [${event.interval[0]}, ${event.interval[1]}], so no value in that interval can satisfy “${event.relation}”; ${partial}.`, `剪除节点 ${event.node}：第 ${event.line} 行的区间为 [${event.interval[0]}, ${event.interval[1]}]，区间内没有值能满足“${event.relation}”；${partial}。`);
  if (event.kind === 'solution') return msg(`Solution at node ${event.node}: ${partial}.`, `在节点 ${event.node} 找到解：${partial}。`);
  return event.reason === 'nodes'
    ? msg(`Stopped at the node safety limit after ${event.node} visited nodes; ${partial}.`, `已访问 ${event.node} 个节点，达到节点安全上限；${partial}。`)
    : msg(`Stopped at the solution safety limit; ${partial}.`, `已达到解数量安全上限；${partial}。`);
}

function renderTrace(value) {
  const events = value?.trace ?? [];
  traceContext.replaceChildren();
  traceCount.textContent = events.length ? `${traceIndex + 1} / ${events.length}` : '0 / 0';
  traceRange.min = '0';
  traceRange.max = String(Math.max(0, events.length - 1));
  traceRange.value = String(Math.min(traceIndex, Math.max(0, events.length - 1)));
  traceRange.disabled = events.length < 2;
  tracePrevious.disabled = events.length === 0 || traceIndex === 0;
  traceNext.disabled = events.length === 0 || traceIndex >= events.length - 1;
  traceCapNote.hidden = !value?.traceTruncated;
  if (!events.length) {
    traceCurrent.textContent = msg('Solve a model to inspect its search.', '求解模型后可查看搜索过程。');
    return;
  }
  traceCurrent.textContent = describeTraceEvent(events[traceIndex]);
  const start = Math.max(0, traceIndex - 2);
  const end = Math.min(events.length, traceIndex + 3);
  for (let index = start; index < end; index += 1) {
    const item = document.createElement('li');
    item.textContent = `${index + 1}. ${describeTraceEvent(events[index])}`;
    if (index === traceIndex) item.setAttribute('aria-current', 'step');
    traceContext.append(item);
  }
}

function showPlaceholder() {
  heading.textContent = msg('Waiting for a model', '等待模型');
  status.textContent = msg('Run the example or edit the model and solve it.', '运行示例，或编辑模型后点击求解。');
  nodeCount.textContent = '—'; prunedCount.textContent = '—'; solutionCount.textContent = '—';
  traceIndex = 0; renderTrace(null);
  wrap.replaceChildren();
  const placeholder = document.createElement('p');
  placeholder.className = 'solution-placeholder';
  placeholder.textContent = msg('Solutions will appear here as assignments that satisfy the model.', '满足模型约束的赋值将显示在这里。');
  wrap.append(placeholder);
}

function showError() {
  heading.textContent = msg('Model needs a fix', '模型需要修正');
  status.textContent = msg(`Could not solve this model: ${errorMessage}`, `无法求解此模型：${errorMessage}`);
  nodeCount.textContent = '—'; prunedCount.textContent = '—'; solutionCount.textContent = '—';
  traceIndex = 0; renderTrace(null);
  wrap.replaceChildren();
  const placeholder = document.createElement('p');
  placeholder.className = 'solution-placeholder';
  placeholder.textContent = msg('Check the line number and grammar above, then solve again.', '请检查上方行号与语法，再次求解。');
  wrap.append(placeholder);
}

function showResult(value) {
  nodeCount.textContent = String(value.nodes);
  prunedCount.textContent = String(value.pruned);
  solutionCount.textContent = String(value.solutions.length);
  heading.textContent = value.solutions.length
    ? msg('Satisfying assignments', '满足约束的赋值')
    : value.limited ? msg('Search limit reached', '已达到搜索上限') : msg('No satisfying assignment', '没有满足条件的赋值');
  status.textContent = value.limited
    ? msg(`Stopped at a safety limit. Showing ${value.solutions.length} solution${value.solutions.length === 1 ? '' : 's'} from ${value.nodes} visited nodes; the search is not exhaustive.`, `已达到安全上限。已访问 ${value.nodes} 个节点并展示 ${value.solutions.length} 个解；搜索尚未穷尽。`)
    : msg(`Finished: ${value.solutions.length} solution${value.solutions.length === 1 ? '' : 's'}, ${value.nodes} visited nodes, ${value.pruned} pruned branches.`, `搜索完成：${value.solutions.length} 个解、访问 ${value.nodes} 个节点、剪除 ${value.pruned} 个分支。`);
  traceIndex = Math.min(traceIndex, Math.max(0, value.trace.length - 1));
  renderTrace(value);
  wrap.replaceChildren();
  if (!value.solutions.length) {
    const empty = document.createElement('p'); empty.className = 'solution-placeholder';
    empty.textContent = value.limited ? msg('Increase the bounds or simplify the model to explore further.', '缩小搜索范围或简化模型后再继续。') : msg('The model is valid, but its constraints cannot all be satisfied.', '模型语法有效，但这些约束无法同时满足。');
    wrap.append(empty); return;
  }
  const table = document.createElement('table'); table.className = 'solution-table';
  const caption = document.createElement('caption'); caption.className = 'projects-visually-hidden'; caption.textContent = msg('Satisfying variable assignments', '满足约束的变量赋值'); table.append(caption);
  const head = document.createElement('thead'); const headerRow = document.createElement('tr');
  for (const label of [msg('Solution', '解'), ...value.variables]) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = label; headerRow.append(th); }
  head.append(headerRow); table.append(head);
  const body = document.createElement('tbody');
  value.solutions.forEach((solution, index) => {
    const row = document.createElement('tr'); const number = document.createElement('td'); number.textContent = String(index + 1); row.append(number);
    for (const name of value.variables) { const cell = document.createElement('td'); cell.textContent = String(solution[name]); row.append(cell); }
    body.append(row);
  });
  table.append(body); wrap.append(table);
}

function solve() {
  errorMessage = '';
  try {
    result = solveModel(input.value);
    traceIndex = 0;
    showResult(result);
  } catch (error) {
    result = null;
    errorMessage = error instanceof Error ? error.message : String(error);
    showError();
  }
}

document.querySelector('#solve-model').disabled = false;
document.querySelector('#load-example').addEventListener('click', () => { input.value = example; result = null; errorMessage = ''; showPlaceholder(); input.focus(); });
document.querySelector('#solve-model').addEventListener('click', solve);
traceRange.addEventListener('input', () => { traceIndex = Number(traceRange.value); renderTrace(result); });
tracePrevious.addEventListener('click', () => { traceIndex = Math.max(0, traceIndex - 1); renderTrace(result); });
traceNext.addEventListener('click', () => { traceIndex = Math.min((result?.trace.length ?? 1) - 1, traceIndex + 1); renderTrace(result); });
input.disabled = false;
input.addEventListener('input', () => { result = null; errorMessage = ''; showPlaceholder(); });
input.addEventListener('keydown', event => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); solve(); } });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && document.activeElement !== input) { input.value = example; result = null; errorMessage = ''; showPlaceholder(); } });
function updateLanguage() { if (result) showResult(result); else if (errorMessage) showError(); else showPlaceholder(); }
showPlaceholder();
new MutationObserver(updateLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
