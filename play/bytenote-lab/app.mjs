import { buildTrie, groupSignatures, linearProbe, processOrder, searchTrie, tokenize } from './structures.mjs';

const tabs = [...document.querySelectorAll('[role="tab"]')];
const panels = [...document.querySelectorAll('[role="tabpanel"]')];
function lang() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; }
function msg(en, zh) { return lang() === 'zh' ? zh : en; }
function write(id, text) { document.querySelector(`#${id}`).textContent = text; }
function showError(id, error) { write(id, msg(`Input error: ${error.message}`, `输入错误：${error.message}`)); }

function activate(tab) {
  tabs.forEach(item => { const active = item === tab; item.setAttribute('aria-selected', String(active)); item.tabIndex = active ? 0 : -1; });
  panels.forEach(panel => { panel.hidden = panel.id !== tab.getAttribute('aria-controls'); });
}
tabs.forEach((tab, index) => {
  tab.disabled = false;
  tab.addEventListener('click', () => activate(tab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    tabs[next].focus(); activate(tabs[next]);
  });
});

for (const id of ['run-trie', 'run-hash', 'run-order', 'run-signatures']) document.querySelector(`#${id}`).disabled = false;

document.querySelector('#run-trie').addEventListener('click', () => {
  try {
    const words = tokenize(document.querySelector('#trie-words').value);
    const prefix = document.querySelector('#trie-prefix').value.toLowerCase().trim();
    if (!/^[a-z0-9_-]{0,32}$/i.test(prefix)) throw new TypeError('Prefix must use letters, numbers, hyphens or underscores.');
    const matches = searchTrie(buildTrie(words), prefix);
    write('trie-output', matches.length ? msg(`Matches: ${matches.join(', ')}`, `匹配：${matches.join('、')}`) : msg('No words match this prefix.', '没有单词匹配此前缀。'));
  } catch (error) { showError('trie-output', error); }
});

document.querySelector('#run-hash').addEventListener('click', () => {
  try {
    const result = linearProbe(tokenize(document.querySelector('#hash-words').value), Number(document.querySelector('#hash-size').value));
    const output = document.querySelector('#hash-output'); output.replaceChildren();
    result.slots.forEach((word, index) => { const slot = document.createElement('span'); slot.textContent = `${index} · ${word ?? '—'}`; output.append(slot); });
    write('hash-summary', msg(`${result.collisions} collision${result.collisions === 1 ? '' : 's'} resolved by linear probing.`, `线性探测解决了 ${result.collisions} 次冲突。`));
  } catch (error) { showError('hash-summary', error); }
});

document.querySelector('#run-order').addEventListener('click', () => {
  try {
    const items = tokenize(document.querySelector('#order-items').value, 100, { preserveCase: true });
    const mode = document.querySelector('#order-mode').value;
    const output = processOrder(items, mode);
    write('order-output', msg(`${mode === 'fifo' ? 'Queue · FIFO' : 'Stack · LIFO'} removed first → ${output.join(' → ') || 'no items'}`, `${mode === 'fifo' ? '队列 · 先进先出' : '栈 · 后进先出'}，取出顺序 → ${output.join(' → ') || '无项目'}`));
  } catch (error) { showError('order-output', error); }
});

document.querySelector('#run-signatures').addEventListener('click', () => {
  try {
    const groups = groupSignatures(tokenize(document.querySelector('#signature-words').value));
    write('signature-output', groups.length ? groups.map(group => `[${group.join(' · ')}]`).join('   ') : msg('No repeated signatures found.', '没有找到重复签名。'));
  } catch (error) { showError('signature-output', error); }
});

function rerunVisible() {
  const activeTab = document.querySelector('[role="tab"][aria-selected="true"]');
  if (!activeTab) return;
  document.querySelector(`#${activeTab.id.replace('tab-', 'run-')}`)?.click();
}
new MutationObserver(rerunVisible).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
for (const id of ['run-trie', 'run-hash', 'run-order', 'run-signatures']) document.querySelector(`#${id}`).click();
