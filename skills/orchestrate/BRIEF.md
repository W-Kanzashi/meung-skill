# Brief template

A child receives its brief and nothing else from this conversation.

```
Role: <role>
Goal: <one sentence: what must be true when you finish>
Why: <what the result feeds into>
Focus: <only for split or duplicate children: the part, sub-question or review focus that is yours>
Start here: <files, directories, commands; for review, include the diff scope and the spec or acceptance criteria to check against>
Constraints:
- You are a delegated child. Do the work yourself and start no subagents.
- [research, review] Edit no files.
- [shared checkout] Leave your changes uncommitted and other agents' uncommitted work in place (unless this brief explicitly names uncommitted files from a previous attempt that you may overwrite); never run `git stash`, `git reset`, `git checkout`, `git restore` or `git clean`.
- [worktree] Commit all your work on your own branch before you finish.
- Leave pushing, pull requests and GitHub to the orchestrator.
- <task-specific: files to leave alone, behaviour to preserve>
Deliverable: <see below>
Stop and report instead of continuing when: <conditions>
```

## Diff scope for a review

- **Shared checkout**: `git diff <base>`, where `<base>` is the commit recorded before the first child, plus `git status` for untracked files.
- **One part on its own branch**: `git diff <base>...<branch>`, where `<base>` is the branch you will merge into, plus the path of the part's worktree to read whole files from.

## Deliverable by role

- `research`: the answer, with `path:line` evidence, and what stayed unverified.
- `review`: findings, each with location, problem, severity and suggested fix.
- Writing roles: files changed, commands run with their results, and anything left undone.
- `general` drafting a spec or an issue: the full draft text (title, body, labels), returned and not posted.
