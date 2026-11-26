import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, stageWorktree, editRejectEmpty, restoreWorktreeFromIndex, unstageToHead, commitIndex, snapshotDiffs, runSyntheticChecks, readPolicy } from './model.mjs';

test('initial state models an unstaged fix: worktree passes while index fails', () => {
  const state = initialState();
  assert.deepEqual(snapshotDiffs(state), { staged: false, unstaged: true, status: ' M' });
  assert.equal(runSyntheticChecks(readPolicy(state, 'worktree')).every(x => x.pass), true);
  assert.equal(runSyntheticChecks(readPolicy(state, 'index')).every(x => x.pass), false);
});

test('staging copies the working snapshot into the index without changing HEAD', () => {
  const state = initialState();
  const staged = stageWorktree(state);
  assert.equal(readPolicy(staged, 'head').rejectEmptyMessage, false);
  assert.equal(readPolicy(staged, 'index').rejectEmptyMessage, true);
  assert.deepEqual(snapshotDiffs(staged), { staged: true, unstaged: false, status: 'M ' });
  assert.equal(runSyntheticChecks(readPolicy(staged, 'index')).every(x => x.pass), true);
});

test('a post-stage edit makes index and working-tree test results diverge', () => {
  const staged = stageWorktree(initialState());
  const edited = editRejectEmpty(staged, false);
  assert.deepEqual(snapshotDiffs(edited), { staged: true, unstaged: true, status: 'MM' });
  assert.equal(runSyntheticChecks(readPolicy(edited, 'index')).every(x => x.pass), true);
  assert.equal(runSyntheticChecks(readPolicy(edited, 'worktree')).every(x => x.pass), false);
});

test('restoring the worktree from index removes only the unstaged divergence', () => {
  const edited = editRejectEmpty(stageWorktree(initialState()), false);
  const restored = restoreWorktreeFromIndex(edited);
  assert.deepEqual(snapshotDiffs(restored), { staged: true, unstaged: false, status: 'M ' });
  assert.equal(readPolicy(restored, 'worktree').rejectEmptyMessage, true);
});

test('unstaging resets the index to HEAD while preserving working-tree edits', () => {
  const staged = stageWorktree(initialState());
  const unstaged = unstageToHead(staged);
  assert.deepEqual(snapshotDiffs(unstaged), { staged: false, unstaged: true, status: ' M' });
  assert.equal(readPolicy(unstaged, 'worktree').rejectEmptyMessage, true);
});

test('committing advances HEAD to the index and leaves later worktree edits visible', () => {
  const edited = editRejectEmpty(stageWorktree(initialState()), false);
  const committed = commitIndex(edited);
  assert.deepEqual(snapshotDiffs(committed), { staged: false, unstaged: true, status: ' M' });
  assert.equal(readPolicy(committed, 'head').rejectEmptyMessage, true);
  assert.equal(readPolicy(committed, 'worktree').rejectEmptyMessage, false);
});

test('state transitions are immutable and policy input is validated', () => {
  const original = initialState();
  stageWorktree(original);
  assert.equal(readPolicy(original, 'index').rejectEmptyMessage, false);
  assert.throws(() => editRejectEmpty(original, 'yes'), TypeError);
  assert.throws(() => readPolicy(original, 'other'), TypeError);
});

test('every synthetic test row exposes expected and actual values', () => {
  const rows = runSyntheticChecks({ rejectEmptyMessage: false });
  assert.equal(rows.length, 3);
  assert.ok(rows.every(row => typeof row.expected === 'boolean' && typeof row.actual === 'boolean'));
  assert.deepEqual(rows.map(row => row.pass), [true, true, false]);
});
