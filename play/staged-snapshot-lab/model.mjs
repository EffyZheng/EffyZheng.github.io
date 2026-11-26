/**
 * Independent in-memory teaching model of HEAD, Git's index, and a working tree.
 * This is not a Git implementation and does not invoke commands or evaluate code.
 */
const clone = value => JSON.parse(JSON.stringify(value));

export function initialState() {
  const head = { 'review-policy.json': { rejectEmptyMessage: false } };
  const index = clone(head);
  const worktree = clone(head);
  worktree['review-policy.json'].rejectEmptyMessage = true;
  return { head, index, worktree };
}

function assertFile(state, file = 'review-policy.json') {
  for (const area of ['head', 'index', 'worktree']) {
    if (!state?.[area]?.[file]) throw new TypeError(`Missing ${file} in ${area}`);
  }
}

export function stageWorktree(state, file = 'review-policy.json') {
  assertFile(state, file);
  const next = clone(state);
  next.index[file] = clone(next.worktree[file]);
  return next;
}

export function editRejectEmpty(state, rejectEmptyMessage, file = 'review-policy.json') {
  assertFile(state, file);
  if (typeof rejectEmptyMessage !== 'boolean') throw new TypeError('Policy value must be boolean');
  const next = clone(state);
  next.worktree[file].rejectEmptyMessage = rejectEmptyMessage;
  return next;
}

export function restoreWorktreeFromIndex(state, file = 'review-policy.json') {
  assertFile(state, file);
  const next = clone(state);
  next.worktree[file] = clone(next.index[file]);
  return next;
}

export function unstageToHead(state, file = 'review-policy.json') {
  assertFile(state, file);
  const next = clone(state);
  next.index[file] = clone(next.head[file]);
  return next;
}

export function commitIndex(state, file = 'review-policy.json') {
  assertFile(state, file);
  const next = clone(state);
  next.head[file] = clone(next.index[file]);
  return next;
}

export function snapshotDiffs(state, file = 'review-policy.json') {
  assertFile(state, file);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  return {
    staged: !same(state.head[file], state.index[file]),
    unstaged: !same(state.index[file], state.worktree[file]),
    status: `${same(state.head[file], state.index[file]) ? ' ' : 'M'}${same(state.index[file], state.worktree[file]) ? ' ' : 'M'}`,
  };
}

function validateReview(review, policy) {
  const problems = [];
  if (!review.author.trim()) problems.push('author is required');
  if (policy.rejectEmptyMessage && !review.message.trim()) problems.push('message cannot be empty');
  return { accepted: problems.length === 0, problems };
}

export function runSyntheticChecks(snapshot) {
  if (!snapshot || typeof snapshot.rejectEmptyMessage !== 'boolean') throw new TypeError('Invalid policy snapshot');
  const cases = [
    { name: 'normal review is accepted', input: { author: 'Kai', message: 'The delivery was on time.' }, expected: true },
    { name: 'missing author is rejected', input: { author: '', message: 'The delivery was on time.' }, expected: false },
    { name: 'empty message is rejected', input: { author: 'Kai', message: '' }, expected: false },
  ];
  return cases.map(test => {
    const actual = validateReview(test.input, snapshot).accepted;
    return { name: test.name, expected: test.expected, actual, pass: actual === test.expected };
  });
}

export function readPolicy(state, area, file = 'review-policy.json') {
  assertFile(state, file);
  if (!['head', 'index', 'worktree'].includes(area)) throw new TypeError('Unknown snapshot');
  return clone(state[area][file]);
}
