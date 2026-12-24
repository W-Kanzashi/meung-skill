# Several children

For splitting one role's work, running writing children at once, or putting several children on the same task. The [limits](SKILL.md#limits) still apply. Name each child's part or focus in its brief.

## Split work

Any role may run several children when its work divides into independent parts:

- **Writing**: parts that touch no common file.
- **Research**: sub-questions, each needing wide reading on its own.
- **Review**: one focus each (correctness, security, standards).

Children on split parts all use the role's first choice, or its fallback when the first choice is unavailable; for `review`, the reviewer the [review gate](SKILL.md#review-gate) picks.

## Duplicates

Several children on the same undivided task (independent reviews of one diff, competing implementations) run only when the user or a [delegating skill](DELEGATING-SKILLS.md) asks.

- **Models**: each duplicate takes a different one: the first choice, then the fallback (for `review`, successive review-chain models, cross-family ones first). Reuse a model only when those run out, and then give each child a different focus.
- **Reviews**: with reviewers on different models, the gate passes cross-family when at least one is outside every author's family; otherwise report a "same-family review".
- **Competing implementations**: each writer uses a [worktree](#worktrees), always. Without commit permission, ask the user to allow commits or to drop the duplicate. You choose which one to merge, by the checks and the spec. An unmerged one does not make its model an author; report it as unmerged and keep its worktree.

## Worktrees

Two or more writing children at once each use `isolation: "worktree"`, and only when the user has allowed commits in this request. Otherwise run them one after another in `isolation: "shared"`. `research` and `review` children stay in `isolation: "shared"`: a worktree leaves out uncommitted edits.

1. **Uncommitted changes from before the request**: ask whether to commit them or run the writing children one after another in `isolation: "shared"` (for competing implementations, whether to commit them or drop the duplicate).
2. **Your own work from this request**: commit it, since a worktree starts from your last commit.
3. **Start the children**, and find each one's path and branch by calling `t3_worktree_list` with its thread id. Only when that tool is absent, run `git worktree list` before starting the first worktree child and again afterwards; the entries that appear belong to this request.
4. **Merge** their branches when they finish.

## Clean up worktrees

Once a child's branch is merged, run `git worktree remove <path>`, then `git branch -d <branch>`, both without `--force`: they refuse when work would be lost. On a refusal, or for work you chose not to merge, keep the worktree and list its path and branch in the report.
