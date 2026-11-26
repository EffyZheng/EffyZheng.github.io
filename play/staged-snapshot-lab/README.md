# Snapshot Lab

An independent browser teaching experiment for the difference between `HEAD`, the Git index, and the checked-out working tree. All snapshots and test inputs are synthetic. The page does not invoke Git or pytest, execute repository code, read local files, persist data, or make network requests.

## Run locally

From the portfolio repository root:

```sh
python3 -m http.server 5058
```

Open the local preview server path `/play/staged-snapshot-lab/`.

## Interactions

The starting worktree contains a small policy fix that is not staged. Run the checks against the worktree and then the index to compare results. Stage the fix, introduce a post-stage regression, restore the worktree from the index, unstage, or commit the staged snapshot. The displayed two-character status is an illustrative model of index-vs-HEAD and worktree-vs-index state; it is not output from `git status`.

The checks call the lab's own small validator with each chosen in-memory policy object and compare its results with explicit expectations. They are real deterministic checks of this independent model, not a replay of the team tool or its test failure.

## Verify

```sh
node --test play/staged-snapshot-lab/model.test.mjs
node --check play/staged-snapshot-lab/model.mjs
node --check play/staged-snapshot-lab/app.mjs
git diff --check
```
