# Testing skills

CI runs these on every PR, on Linux and Windows. Run them before you push:

```sh
node tests/static.mjs                  # scripts parse, Markdown links resolve
node tests/guest-repo/scenarios.mjs    # guest-repo on throwaway repos, with a fake GitHub
```

## When to add `--claude`

By default, the scenarios predict which instruction files Claude Code loads, from the rule in `claudeLoads` in `tests/guest-repo/scenarios.mjs`. CI has only that prediction, so it stays green if Claude Code changes the rule. `--claude` starts real sessions for scenarios 1 and 2, and uses the user's quota.

Add it when:

- the change touches `skills/guest-repo/templates/`, or where `guest-repo.mjs` writes instruction files;
- Claude Code is newer than the version named above `claudeLoads`. When the run passes, update that version.

Put the result in the PR, since CI cannot show it.

## Testing what Claude Code loads

To measure a loading rule yourself, run `claude -p` in a throwaway repo and ask for a fact that only the file under test states.

- **Put the repo in the OS temp folder.** Claude Code deliberately ignores instruction files inside its session scratchpad, so every test there reports "not loaded".
- **Include a control**: the same question in a repo with only a `CLAUDE.md`. If the control fails, the setup is broken and the other results mean nothing.
- **Give each file its own fact**, so the answer shows which files loaded.
