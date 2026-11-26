export function tokenize(input, limit = 100, { preserveCase = false } = {}) {
  if (typeof input !== 'string') throw new TypeError('Input must be text.');
  const words = input.trim() ? input.trim().split(/[\s,]+/) : [];
  if (words.length > limit) throw new RangeError(`Use at most ${limit} items.`);
  if (words.some(word => !/^[a-z0-9_-]{1,32}$/i.test(word))) throw new TypeError('Use letters, numbers, hyphens or underscores only.');
  return preserveCase ? words : words.map(word => word.toLowerCase());
}

export function buildTrie(words) {
  const root = { children: new Map(), terminal: false };
  for (const original of words) {
    const word = original.toLowerCase();
    let node = root;
    for (const character of word) {
      if (!node.children.has(character)) node.children.set(character, { children: new Map(), terminal: false });
      node = node.children.get(character);
    }
    node.terminal = true;
  }
  return root;
}

export function searchTrie(root, prefix, limit = 20) {
  let node = root;
  for (const character of prefix.toLowerCase()) {
    node = node.children.get(character);
    if (!node) return [];
  }
  const matches = [];
  function collect(current, value) {
    if (matches.length >= limit) return;
    if (current.terminal) matches.push(value);
    for (const [character, child] of [...current.children].sort(([a], [b]) => a.localeCompare(b))) collect(child, value + character);
  }
  collect(node, prefix.toLowerCase());
  return matches;
}

export function linearProbe(words, size) {
  if (!Number.isInteger(size) || size < 3 || size > 31) throw new RangeError('Table size must be an integer from 3 to 31.');
  const slots = Array.from({ length: size }, () => null);
  const records = [];
  let collisions = 0;
  for (const word of words) {
    const normalized = word.toLowerCase();
    const home = [...normalized].reduce((sum, character) => sum + character.codePointAt(0), 0) % size;
    let index = home;
    let probes = 0;
    while (slots[index] !== null && slots[index] !== normalized && probes < size) {
      collisions += 1;
      probes += 1;
      index = (index + 1) % size;
    }
    if (probes === size && slots[index] !== null && slots[index] !== normalized) throw new RangeError('Table is full; increase its size or remove items.');
    if (slots[index] === null) slots[index] = normalized;
    records.push({ word: normalized, home, index, probes, duplicate: slots[index] === normalized && records.some(record => record.word === normalized) });
  }
  return { slots, records, collisions };
}

export function processOrder(items, mode = 'fifo') {
  if (!['fifo', 'lifo'].includes(mode)) throw new TypeError('Order mode must be fifo or lifo.');
  const pending = [...items];
  const output = [];
  while (pending.length) output.push(mode === 'fifo' ? pending.shift() : pending.pop());
  return output;
}

export function groupSignatures(words) {
  const groups = new Map();
  for (const word of words) {
    const key = [...word.toLowerCase()].sort().join('');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(word.toLowerCase());
  }
  return [...groups.values()].filter(group => group.length > 1).sort((a, b) => a[0].localeCompare(b[0]));
}
