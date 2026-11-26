export const VOCABULARY = [
  { id: 'neko', kanji: '猫', kana: 'ねこ', romaji: 'neko', en: 'cat', zh: '猫' },
  { id: 'mizu', kanji: '水', kana: 'みず', romaji: 'mizu', en: 'water', zh: '水' },
  { id: 'yama', kanji: '山', kana: 'やま', romaji: 'yama', en: 'mountain', zh: '山' },
  { id: 'hon', kanji: '本', kana: 'ほん', romaji: 'hon', en: 'book', zh: '书' },
  { id: 'taberu', kanji: '食べる', kana: 'たべる', romaji: 'taberu', en: 'to eat', zh: '吃' },
  { id: 'ookii', kanji: '大きい', kana: 'おおきい', romaji: 'ōkii', en: 'big', zh: '大' },
  { id: 'gakkou', kanji: '学校', kana: 'がっこう', romaji: 'gakkou', en: 'school', zh: '学校' },
  { id: 'tomodachi', kanji: '友達', kana: 'ともだち', romaji: 'tomodachi', en: 'friend', zh: '朋友' },
];

export function createReviewState(word) {
  return { ...word, repetitions: 0, intervalDays: 0, easeFactor: 2.5 };
}

export function rateReview(card, quality) {
  if (!Number.isInteger(quality) || quality < 0 || quality > 5) throw new RangeError('Recall quality must be an integer from 0 to 5.');
  const easeFactor = Math.max(1.3, card.easeFactor + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (quality < 3) return { ...card, repetitions: 0, intervalDays: 1, easeFactor };
  const intervalDays = card.repetitions === 0 ? 1 : card.repetitions === 1 ? 6 : Math.max(1, Math.round(card.intervalDays * card.easeFactor));
  return { ...card, repetitions: card.repetitions + 1, intervalDays, easeFactor };
}

export function reviewSession(words, ratings) {
  if (words.length !== ratings.length) throw new RangeError('Every reviewed card needs one rating.');
  return words.map((word, index) => rateReview(createReviewState(word), ratings[index]));
}
