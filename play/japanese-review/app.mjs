import { createReviewState, rateReview, VOCABULARY } from './scheduler.mjs';

let deck = VOCABULARY.map(createReviewState);
let index = 0;
let revealed = false;
let ratings = [];
let lastInterval = null;
const answer = document.querySelector('#word-answer');
const controls = document.querySelector('#rating-controls');
const card = document.querySelector('#review-card');
const summary = document.querySelector('#session-summary');
const status = document.querySelector('#review-status');

function lang() { return document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'; }
function msg(en, zh) { return lang() === 'zh' ? zh : en; }
function setDisabled(selector, disabled) { document.querySelectorAll(selector).forEach(button => { button.disabled = disabled; }); }

function render() {
  if (index >= deck.length) {
    card.hidden = true;
    summary.hidden = false;
    const mean = ratings.length ? Math.round(ratings.reduce((sum, item) => sum + item.quality, 0) / ratings.length) : 0;
    document.querySelector('#summary-copy').textContent = msg(`You reviewed ${ratings.length} words. Average recall rating: ${mean} / 5. These intervals are an illustration; this visit does not save a study history.`, `你复习了 ${ratings.length} 个词，平均记忆评分为 ${mean} / 5。这些间隔仅作演示，本次访问不会保存学习记录。`);
    return;
  }
  card.hidden = false;
  summary.hidden = true;
  const word = deck[index];
  document.querySelector('#word-front').textContent = word.kanji;
  document.querySelector('#word-kana').textContent = word.kana;
  document.querySelector('#word-romaji').textContent = word.romaji;
  document.querySelector('#word-meaning').textContent = lang() === 'zh' ? word.zh : word.en;
  document.querySelector('#word-index').textContent = String(index + 1).padStart(2, '0');
  document.querySelector('#progress-count').textContent = `${index + 1} / ${deck.length}`;
  answer.hidden = !revealed;
  controls.hidden = !revealed;
  setDisabled('[data-quality]', !revealed);
  status.textContent = revealed
    ? msg('Choose the rating that best matches your recall.', '选择最符合实际记忆情况的评分。')
    : lastInterval === null ? msg('Ready when you are.', '准备好后即可开始。')
      : msg(`Last answer scheduled for review in ${lastInterval} day${lastInterval === 1 ? '' : 's'}.`, `上一个词已安排在 ${lastInterval} 天后复习。`);
}

function reveal() {
  if (index >= deck.length || revealed) return;
  revealed = true;
  render();
  document.querySelector('[data-quality="1"]').focus();
}

function rate(quality) {
  if (!revealed || index >= deck.length) return;
  deck[index] = rateReview(deck[index], quality);
  ratings.push({ word: deck[index].kanji, quality, intervalDays: deck[index].intervalDays });
  const interval = deck[index].intervalDays;
  lastInterval = interval;
  index += 1;
  revealed = false;
  if (index < deck.length) {
    document.querySelector('#progress-count').textContent = `${index + 1} / ${deck.length}`;
  }
  render();
  if (index < deck.length) document.querySelector('#reveal-word').focus();
  else document.querySelector('#restart-summary').focus();
}

function restart() {
  deck = VOCABULARY.map(createReviewState);
  index = 0; revealed = false; ratings = []; lastInterval = null;
  render();
  document.querySelector('#reveal-word').focus();
}

document.querySelector('#reveal-word').disabled = false;
document.querySelector('#restart-session').disabled = false;
document.querySelector('#restart-summary').disabled = false;
controls.hidden = true;
document.querySelector('#reveal-word').addEventListener('click', reveal);
document.querySelectorAll('[data-quality]').forEach(button => button.addEventListener('click', () => rate(Number(button.dataset.quality))));
document.querySelector('#restart-session').addEventListener('click', restart);
document.querySelector('#restart-summary').addEventListener('click', restart);
function updateLanguage() { render(); }
new MutationObserver(updateLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
render();
