import { analyzeLogs, SAMPLE_LOGS } from './analyzer.mjs';

const input = document.querySelector('#log-input');
const level = document.querySelector('#level-filter');
const service = document.querySelector('#service-filter');
const query = document.querySelector('#query-filter');
const run = document.querySelector('#analyze-logs');
const status = document.querySelector('#analysis-status');

const message = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;

function fillList(target, rows) {
  target.replaceChildren();
  if (!rows.length) {
    const item = document.createElement('li');
    item.textContent = message('No matching values', '没有匹配项');
    target.append(item);
    return;
  }
  for (const [name, count] of rows) {
    const item = document.createElement('li');
    const label = document.createElement('span');
    const value = document.createElement('span');
    label.textContent = name;
    value.textContent = String(count);
    item.append(label, value);
    target.append(item);
  }
}

function render() {
  try {
    const result = analyzeLogs(input.value, { level: level.value, service: service.value, query: query.value });
    document.querySelector('#valid-count').textContent = String(result.validCount);
    document.querySelector('#invalid-count').textContent = String(result.invalid.length);
    document.querySelector('#failed-count').textContent = String(result.failedLogins);
    document.querySelector('#visible-count').textContent = String(result.filtered.length);
    fillList(document.querySelector('#level-summary'), result.byLevel);
    fillList(document.querySelector('#service-summary'), result.byService);
    const rows = document.querySelector('#record-rows');
    rows.replaceChildren();
    for (const record of result.filtered.slice(0, 100)) {
      const row = document.createElement('tr');
      for (const value of [record.timestamp.slice(11, 19), record.level, `${record.service} · ${record.event}`, record.host]) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      rows.append(row);
    }
    if (!result.filtered.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 4;
      cell.textContent = message('No records match these filters.', '没有记录符合这些筛选条件。');
      row.append(cell);
      rows.append(row);
    }
    const invalid = document.querySelector('#invalid-list');
    invalid.replaceChildren();
    if (result.invalid.length) {
      const title = document.createElement('h3');
      title.textContent = message('Lines to review', '需检查的行');
      const list = document.createElement('ul');
      for (const item of result.invalid.slice(0, 20)) {
        const li = document.createElement('li');
        li.textContent = message(`Line ${item.line}: ${item.reason}`, `第 ${item.line} 行：${translateReason(item.reason)}`);
        list.append(li);
      }
      invalid.append(title, list);
      if (result.invalid.length > 20) {
        const more = document.createElement('p');
        more.textContent = message(`Showing 20 of ${result.invalid.length} invalid lines.`, `显示 ${result.invalid.length} 行无效记录中的前 20 行。`);
        invalid.append(more);
      }
    }
    status.textContent = message(`${result.validCount} valid · ${result.invalid.length} invalid · ${result.filtered.length} visible`, `${result.validCount} 条有效 · ${result.invalid.length} 条无效 · ${result.filtered.length} 条可见`);
  } catch (error) {
    status.textContent = message(error.message, translateReason(error.message));
    document.querySelector('#valid-count').textContent = '—';
    document.querySelector('#invalid-count').textContent = '—';
    document.querySelector('#failed-count').textContent = '—';
    document.querySelector('#visible-count').textContent = '—';
    for (const selector of ['#level-summary', '#service-summary', '#record-rows', '#invalid-list']) document.querySelector(selector).replaceChildren();
  }
}

function translateReason(reason) {
  const translations = [
    [/^Input exceeds (\d+) characters\.$/, '输入超过 $1 个字符。'],
    [/^Input exceeds (\d+) lines\.$/, '输入超过 $1 行。'],
    [/^Missing required field: (.+)\.$/, '缺少必填字段：$1。'],
    [/^Duplicate field: (.+)\.$/, '字段重复：$1。'],
    [/^Unknown level: (.+)\.$/, '未知级别：$1。'],
    [/^Malformed key=value field\.$/, 'key=value 字段格式错误。'],
    [/^Fields must be separated by whitespace\.$/, '字段之间必须以空白分隔。'],
    [/^Timestamp must be an ISO-8601 date-time with a timezone\.$/, '时间戳必须是带时区的 ISO-8601 日期时间。'],
  ];
  for (const [pattern, translated] of translations) if (pattern.test(reason)) return reason.replace(pattern, translated);
  return reason;
}

run.disabled = false;
document.querySelector('#reset-sample').disabled = false;
document.querySelector('#reset-sample').addEventListener('click', () => {
  input.value = SAMPLE_LOGS;
  level.value = '';
  service.value = '';
  query.value = '';
  render();
  input.focus();
});
run.addEventListener('click', render);
for (const control of [level, service, query]) control.addEventListener('input', render);
level.addEventListener('change', render);
input.addEventListener('input', render);
new MutationObserver(() => {
  render();
  for (const placeholder of document.querySelectorAll('[data-placeholder-en]')) placeholder.placeholder = document.documentElement.lang.startsWith('zh') ? placeholder.dataset.placeholderZh : placeholder.dataset.placeholderEn;
}).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
render();
