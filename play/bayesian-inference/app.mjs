import { infer } from './model.mjs';

const $ = (selector) => document.querySelector(selector);
const variables = ['rain', 'sprinkler', 'wet'];
const labels = {
  en: { rain: 'Rain', sprinkler: 'Sprinkler', wet: 'Wet grass', yes: 'Yes', no: 'No', none: 'no evidence', query: 'query', unknown: 'Unobserved', result: 'The query matches the evidence with zero probability.', computed: (n, a, b) => `Enumerated ${n} assignments · matching weight ${a.toFixed(5)} / evidence weight ${b.toFixed(5)}.`, instructions: 'The result updates when the query or evidence changes.' },
  zh: { rain: '降雨', sprinkler: '洒水器', wet: '草地湿润', yes: '是', no: '否', none: '无证据', query: '查询变量', unknown: '未观测', result: '符合当前证据的状态概率为零，无法计算该后验概率。', computed: (n, a, b) => `已枚举 ${n} 种状态 · 匹配权重 ${a.toFixed(5)} / 证据权重 ${b.toFixed(5)}。`, instructions: '查询变量或证据发生变化时，结果会重新计算。' }
};
const locale = () => document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
const copy = () => labels[locale()];

function readEvidence() {
  return Object.fromEntries(variables.flatMap((variable) => {
    const value = $(`#evidence-${variable}`).value;
    return value === 'unknown' ? [] : [[variable, value === 'true']];
  }));
}

function syncQueryControl() {
  const query = $('#query-variable').value;
  for (const variable of variables) {
    const select = $(`#evidence-${variable}`);
    const isQuery = variable === query;
    select.disabled = isQuery;
    if (isQuery) select.value = 'unknown';
  }
}

function update() {
  const query = $('#query-variable').value;
  syncQueryControl();
  const evidence = readEvidence();
  const t = copy();
  const result = infer(query, evidence);
  $('#result-query').textContent = t[query];
  const evidenceEntries = Object.entries(evidence);
  $('#result-evidence').textContent = evidenceEntries.length
    ? evidenceEntries.map(([variable, value]) => `${t[variable]} = ${value ? t.yes : t.no}`).join(locale() === 'zh' ? '，' : ', ')
    : t.none;
  const probability = result.probability;
  $('#result-probability').textContent = probability === null ? '—' : `${(probability * 100).toFixed(1)}%`;
  $('#probability-fill').style.transform = `scaleX(${probability ?? 0})`;
  $('#probability-fill').setAttribute('aria-hidden', 'true');
  $('#calculation-text').textContent = t.computed(result.assignmentsChecked, result.matchingMass, result.evidenceMass);
  $('#inference-status').textContent = probability === null ? t.result : t.instructions;
  $('#probability-track').setAttribute('aria-label', probability === null ? t.result : `${t[query]} ${t.yes}: ${(probability * 100).toFixed(1)}%`);
  for (const variable of variables) {
    const node = $(`.network-node[data-node="${variable}"]`);
    const value = evidence[variable];
    node.classList.toggle('is-query', variable === query);
    node.classList.toggle('is-observed-yes', value === true);
    node.classList.toggle('is-observed-no', value === false);
    node.querySelector('.node-state').textContent = variable === query ? t.query : value === true ? t.yes : value === false ? t.no : t.unknown;
  }
}

for (const selector of ['#query-variable', '#evidence-rain', '#evidence-sprinkler', '#evidence-wet']) {
  $(selector).disabled = false;
  $(selector).addEventListener('change', update);
}
$('#reset-inference').disabled = false;
$('#reset-inference').addEventListener('click', () => {
  $('#query-variable').value = 'rain';
  for (const variable of variables) $(`#evidence-${variable}`).value = 'unknown';
  update();
  $('#query-variable').focus({ preventScroll: true });
});
new MutationObserver(update).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
update();
