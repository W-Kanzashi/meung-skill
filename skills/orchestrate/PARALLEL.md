# Several children

For writing parts at once, splitting one role's work, or putting several children on the same task. The [limits](SKILL.md#limits) still apply. Name each child's part or focus in its brief.

## Write parts at once

Needs [commits allowed](SKILL.md#project-settings). Work the **frontier**: the parts not yet started whose needed parts are all merged, and which share no file with one another or with a started part not yet merged. Start the whole frontier at once, each part in `isolation: "worktree"`, and recompute it after every merge.

Before the first one:

1. When uncommitted changes from before the request are present, ask whether to commit them or run the writing children one after another in `isolation: "shared"`.
2. On the default branch, create a new branch and switch to it.
3. Commit your own work from this request, since a worktree starts from your last commit.
4. Only when the `t3_worktree_list` tool is absent, run `git worktree list` and keep the output.

Take each part through this sequence as soon as it finishes, while the others are still being written:

1. **Find** its path and branch by calling `t3_worktree_list` with the child's thread id. Without that tool, run `git worktree list` again: the entries missing from the first output belong to this request.
2. **Review** it, when the whole change will be [non-trivial](SKILL.md#review-gate). The authors are those of this part. The review takes the next free slot, ahead of the frontier.
3. **Merge** its branch, resolve conflicts, and fix or reject every finding.

When every part has been through all three, run the checks on the merged result. Give it one more review only when a merge had conflicts, one part depends on another's code, or your fixes are themselves non-trivial. That single review also serves as the gate's re-check.

## Split a role

Any role may run several children when its work divides:

- **Writing**: parts, as above.
- **Research**: sub-questions, each needing wide reading on its own.
- **Review**: one focus each (correctness, security, standards), for a large diff.

Children on split work all use the role's first choice, or its fallback when the first choice is unavailable; for `review`, the reviewer the [review gate](SKILL.md#review-gate) picks. `research` and `review` children always use `isolation: "shared"`: a worktree leaves out uncommitted edits.

## Duplicates

Several children on the same undivided task (independent reviews of one diff, competing implementations) run only when the user or a [delegating skill](DELEGATING-SKILLS.md) asks.

- **Models**: each duplicate takes a different one: the first choice, then the fallback (for `review`, successive review-chain models, cross-family ones first). Reuse a model only when those run out, and then give each child a different focus.
- **Reviews**: with reviewers on different models, the gate passes cross-family when at least one is outside every author's family; otherwise report a "same-family review".
- **Competing implementations**: each writer uses `isolation: "worktree"`, always, after the preparations above. Without commit permission, or when the user keeps their earlier changes uncommitted, ask the user to allow commits or to drop the duplicate. You choose which one to merge, by the checks and the spec. An unmerged one does not make its model an author; report it as unmerged and keep its worktree.

## Clean up worktrees

Once a child's branch is merged, run `git worktree remove <path>`, then `git branch -d <branch>`, both without `--force`: they refuse when work would be lost. On a refusal, or for work you chose not to merge, keep the worktree and list its path and branch in the report.
