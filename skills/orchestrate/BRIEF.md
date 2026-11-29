# Brief template

A child receives its brief and nothing else from this conversation. Fill `<temp root>` and `<skill discovery>` from the project settings; drop the skill-discovery line when that setting is unset.

```
Role: <role>
Goal: <one sentence: what must be true when you finish>
Why: <what the result feeds into>
Start here: <files, directories, commands>
Constraints:
- You are a delegated child. Do the work yourself and start no subagents.
- [research, review] Edit no files.
- [writing roles] Run `<skill discovery>` before your first edit and load any matching skill.
- Temporary files go under <temp root>/<request-slug>/.
- [shared checkout] Leave your changes uncommitted and other agents' uncommitted work in place; never run `git stash`, `git reset` or `git checkout`.
- [worktree] Commit on your own branch.
- Leave pushing, pull requests and GitHub to the orchestrator.
- <task-specific: files to leave alone, behaviour to preserve>
Deliverable: <see below>
Stop and report instead of continuing when: <conditions>
```

## Deliverable by role

- `research`: the answer, with `path:line` evidence, and what stayed unverified.
- `review`: findings, each with location, problem, severity and suggested fix.
- Writing roles: files changed, commands run with their results, and anything left undone.
