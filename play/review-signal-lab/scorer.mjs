export const MAX_REVIEW_LENGTH = 2000;

const PROMOTIONAL = ['best ever', 'must try', 'highly recommend', 'life changing'];
const URGENCY = ["act now", 'limited time', "don't miss", 'dont miss', "don't wait", 'dont wait'];
const LOW_CONTEXT_MIN = 45;
const STOP_WORDS = new Set(['the', 'and', 'for', 'was', 'with', 'this', 'that', 'very', 'are', 'but', 'you', 'they', 'their', 'our', 'has', 'had', 'have', 'from']);

export function analyzeReview(text) {
  if (typeof text !== 'string') throw new TypeError('Review must be text.');
  if (text.length > MAX_REVIEW_LENGTH) throw new RangeError(`Review exceeds ${MAX_REVIEW_LENGTH} characters.`);
  const normalized = text.toLocaleLowerCase();
  const words = text.match(/[\p{L}\p{N}']+/gu) ?? [];
  const cues = [];
  const promotional = PROMOTIONAL.filter(phrase => normalized.includes(phrase));
  if (promotional.length) cues.push({ id: 'promotional', points: Math.min(36, promotional.length * 18), detail: promotional });
  const urgency = URGENCY.filter(phrase => normalized.includes(phrase));
  if (urgency.length) cues.push({ id: 'urgency', points: Math.min(18, urgency.length * 18), detail: urgency });
  const punctuation = text.match(/[!?]{2,}/g) ?? [];
  if (punctuation.length) cues.push({ id: 'punctuation', points: Math.min(12, punctuation.length * 6), detail: punctuation });
  const capitalized = text.match(/\b[A-Z]{4,}\b/g) ?? [];
  if (capitalized.length) cues.push({ id: 'capitalization', points: Math.min(12, capitalized.length * 6), detail: capitalized });
  const counts = new Map();
  for (const word of words) {
    const key = word.toLocaleLowerCase().replace(/^'+|'+$/g, '');
    if (key.length >= 4 && !STOP_WORDS.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const repeated = [...counts].filter(([, count]) => count >= 3).map(([word, count]) => `${word} ×${count}`);
  if (repeated.length) cues.push({ id: 'repetition', points: Math.min(12, repeated.length * 6), detail: repeated });
  const length = text.trim().length;
  if (length > 0 && length < LOW_CONTEXT_MIN) cues.push({ id: 'low-context', points: 8, detail: [`${length} characters`] });
  const score = Math.min(100, cues.reduce((total, cue) => total + cue.points, 0));
  return {
    score,
    cues,
    characterCount: length,
    wordCount: words.length,
    interpretation: score === 0 ? 'few' : score < 30 ? 'some' : 'several',
  };
}
