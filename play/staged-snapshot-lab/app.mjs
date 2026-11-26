import { initialState, stageWorktree, editRejectEmpty, restoreWorktreeFromIndex, unstageToHead, commitIndex, snapshotDiffs, runSyntheticChecks, readPolicy } from './model.mjs';

let state = initialState();
let target = 'worktree';
let actionMessage = 'initial';
const copy = {
  en: {
    initial: 'The working tree begins with a fix that has not been staged.', staged: 'Copied working-tree snapshot into the index.', removedFix: 'Removed the fix from the working-tree snapshot.', restored: 'Working tree restored from the index.', unstaged: 'Index reset to HEAD; working-tree content stayed as-is.', committed: 'HEAD advanced to the indexed snapshot.',
    pass: 'PASS', fail: 'FAIL', yes: 'Reject empty message: yes', no: 'Reject empty message: no', clean: 'No diff', stagedDiff: 'Staged change', unstagedDiff: 'Unstaged change',
    target: 'Test target', rows: ['Normal review is accepted', 'Missing author is rejected', 'Empty message is rejected'], expected: 'Expected', actual: 'Actual', selected: 'Selected',
    explainer: 'These checks run a small validation function against the selected in-memory policy snapshot. They do not launch pytest or execute Git.'
  },
  zh: {
    initial: '工作树初始包含一项尚未暂存的修复。', staged: '已将工作树快照复制到索引。', removedFix: '已从工作树快照中移除修复。', restored: '已根据索引恢复工作树。', unstaged: '索引已重置为 HEAD；工作树内容保持不变。', committed: 'HEAD 已前移至索引快照。',
    pass: '通过', fail: '失败', yes: '拒绝空评论：是', no: '拒绝空评论：否', clean: '无差异', stagedDiff: '已暂存更改', unstagedDiff: '未暂存更改',
    target: '测试目标', rows: ['接受正常评论', '拒绝缺少作者的评论', '拒绝空评论内容'], expected: '预期', actual: '实际', selected: '当前选择',
    explainer: '这些检查会针对所选的内存策略快照运行一个小型校验函数，不会启动 pytest 或执行 Git。'
  }
};
const current = () => document.documentElement.lang.startsWith('zh') ? copy.zh : copy.en;
const byId = id => document.getElementById(id);
function render() {
  const text = current();
  for (const area of ['head', 'index', 'worktree']) {
    const policy = readPolicy(state, area);
    const panel = document.querySelector(`[data-snapshot="${area}"]`);
    panel.querySelector('.policy-value').textContent = String(policy.rejectEmptyMessage);
    panel.querySelector('.policy-reading').textContent = policy.rejectEmptyMessage ? text.yes : text.no;
    panel.classList.toggle('is-selected', area === target);
    panel.querySelector('.snapshot-selection').textContent = area === target ? text.selected : '';
    panel.querySelector('.run-snapshot').setAttribute('aria-pressed', String(area === target));
    const indicator = panel.querySelector('.snapshot-diff');
    indicator.textContent = area === 'head'
      ? text.clean
      : area === 'index' ? (snapshotDiffs(state).staged ? text.stagedDiff : text.clean)
      : (snapshotDiffs(state).unstaged ? text.unstagedDiff : text.clean);
  }
  const policy = readPolicy(state, target);
  const checks = runSyntheticChecks(policy);
  const list = byId('test-results'); list.replaceChildren();
  for (let i=0;i<checks.length;i++) {
    const result = checks[i], row=document.createElement('li'), name=document.createElement('span'), badge=document.createElement('strong'), detail=document.createElement('small');
    name.textContent=text.rows[i]; badge.textContent=result.pass?text.pass:text.fail; badge.className=result.pass?'test-pass':'test-fail';
    detail.textContent=`${text.expected}: ${result.expected ? text.pass : text.fail} · ${text.actual}: ${result.actual ? text.pass : text.fail}`;
    row.append(name,badge,detail); list.append(row);
  }
  byId('run-status').textContent=`${text.target}: ${target}. ${text.explainer}`;
  const diff=snapshotDiffs(state);
  byId('status-pair').textContent=diff.status;
  byId('status-description').textContent=`Index vs HEAD: ${diff.staged?text.stagedDiff:text.clean} · Worktree vs index: ${diff.unstaged?text.unstagedDiff:text.clean}`;
  byId('action-status').textContent = text[actionMessage];
}

for (const id of ['stage-worktree','inject-regression','restore-worktree','unstage-index','commit-index','run-checks']) byId(id).disabled=false;
document.querySelectorAll('.run-snapshot').forEach(button => { button.disabled = false; });
for (const area of ['head','index','worktree']) document.querySelector(`[data-snapshot="${area}"] .run-snapshot`).addEventListener('click',()=>{target=area;render();});
byId('stage-worktree').addEventListener('click',()=>{state=stageWorktree(state);actionMessage='staged';render();});
byId('inject-regression').addEventListener('click',()=>{state=editRejectEmpty(state,false);actionMessage='removedFix';render();});
byId('restore-worktree').addEventListener('click',()=>{state=restoreWorktreeFromIndex(state);actionMessage='restored';render();});
byId('unstage-index').addEventListener('click',()=>{state=unstageToHead(state);actionMessage='unstaged';render();});
byId('commit-index').addEventListener('click',()=>{state=commitIndex(state);actionMessage='committed';render();});
byId('run-checks').addEventListener('click',render);
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
render();
