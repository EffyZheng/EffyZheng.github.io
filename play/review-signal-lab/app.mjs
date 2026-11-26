import { analyzeReview, MAX_REVIEW_LENGTH } from './scorer.mjs';

const textarea = document.querySelector('#review-text');
const examples = {
  ordinary: 'The broth was rich and the room was quiet. We arrived at seven, shared two bowls, and waited about fifteen minutes for tea.',
  promo: 'Best ever! You must try this. Act now — limited time.',
  shout: 'WOW AMAZING!!!! REALLY?? GREAT!!!',
};
const cueNames = {
  promotional: ['Promotional phrases', '促销短语'],
  urgency: ['Urgency language', '紧迫措辞'],
  punctuation: ['Repeated emphasis marks', '重复强调标点'],
  capitalization: ['Uppercase words', '全大写单词'],
  repetition: ['Repeated content terms', '重复内容词'],
  'low-context': ['Limited text context', '文本上下文有限'],
};
const msg = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
let analyzedText = textarea.value;

function render() {
  try {
    const result = analyzeReview(textarea.value);
    document.querySelector('#score-value').textContent = String(result.score);
    document.querySelector('.score-track').setAttribute('aria-valuenow', String(result.score));
    document.querySelector('.score-track').setAttribute('aria-label', msg('Illustrative surface signal score', '示意性文本表面信号分'));
    document.querySelector('#score-fill').style.width = `${result.score}%`;
    document.querySelector('#char-count').textContent = String(result.characterCount);
    document.querySelector('#word-count').textContent = String(result.wordCount);
    document.querySelector('#cue-count').textContent = String(result.cues.length);
    document.querySelector('#score-reading').textContent = result.interpretation === 'few'
      ? msg('Few visible surface cues', '可见表面信号较少')
      : result.interpretation === 'some' ? msg('Some cues to inspect', '有少量信号可供检查') : msg('Several cues to inspect', '有多项信号可供检查');
    const list = document.querySelector('#cue-list');
    list.replaceChildren();
    if (!result.cues.length) {
      const item = document.createElement('li');
      item.textContent = msg('No listed surface pattern matched this text.', '此文本未命中列出的表面模式。');
      list.append(item);
    }
    for (const cue of result.cues) {
      const item = document.createElement('li');
      const header = document.createElement('div');
      const name = document.createElement('strong');
      const points = document.createElement('span');
      const detail = document.createElement('p');
      name.textContent = msg(...cueNames[cue.id]);
      points.textContent = `+${cue.points}`;
      detail.textContent = cue.detail.join(' · ');
      header.append(name, points);
      item.append(header, detail);
      list.append(item);
    }
    document.querySelector('#input-status').textContent = msg('Analysis updated from the current text. No network request is made.', '已根据当前文本更新分析；不会发送网络请求。');
    analyzedText = textarea.value;
  } catch (error) {
    document.querySelector('#score-value').textContent = '—';
    document.querySelector('.score-track').setAttribute('aria-valuenow', '0');
    document.querySelector('.score-track').setAttribute('aria-label', msg('Illustrative surface signal score', '示意性文本表面信号分'));
    document.querySelector('#score-fill').style.width = '0%';
    document.querySelector('#char-count').textContent = '—';
    document.querySelector('#word-count').textContent = '—';
    document.querySelector('#cue-count').textContent = '—';
    document.querySelector('#cue-list').replaceChildren();
    document.querySelector('#input-status').textContent = msg(error.message, localizeError(error));
  }
}

function localizeError(error) {
  return error instanceof RangeError
    ? `评论文本不能超过 ${MAX_REVIEW_LENGTH} 个字符。`
    : '评论文本必须是字符串。';
}

const analyzeButton = document.querySelector('#analyze-review');
for (const id of ['example-select', 'load-example', 'clear-review']) document.querySelector(`#${id}`).disabled = false;
analyzeButton.disabled = false;
document.querySelector('#load-example').addEventListener('click', () => {
  textarea.value = examples[document.querySelector('#example-select').value] ?? examples.ordinary;
  render();
  textarea.focus();
});
document.querySelector('#clear-review').addEventListener('click', () => {
  textarea.value = '';
  render();
  textarea.focus();
});
analyzeButton.addEventListener('click', render);
textarea.addEventListener('input', () => {
  if (textarea.value !== analyzedText) document.querySelector('#input-status').textContent = msg('Text changed. Inspect the signals to update the trace.', '文本已修改；请检查信号以更新分析。');
});
textarea.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    render();
  }
});
new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
render();
