---
name: guest-repo
description: Set up my agent workflow in a repo I do not own, as private files git ignores, copied into every worktree. Run once per repo, and again to update, change or remove it.
disable-model-invocation: true
---

# Guest repo

Puts the user's agent workflow in a **guest repo**: one they work in but do not own, whose other contributors must not have to notice or adapt to it. Claude Code only: other agents do not read `CLAUDE.local.md`.

The sources live in `~/.meung-skill/`, and [`guest-repo.mjs`](guest-repo.mjs) beside this file copies them into worktrees:

- `profile/`: the **personal profile**, used in every guest repo. `instructions.md` holds the user's own instructions, `orchestrate.md` the `orchestrate` tables.
- `repos/<host>/<owner>/<name>/`: what differs in one repo. `repo.json` (written by the script), and optionally `instructions.md`, `orchestrate.md` (replaces the profile's) and `issue-tracker.md` (replaces the built-in GitHub one).

Below, `guest-repo` stands for `node <this skill's folder>/guest-repo.mjs`, run from inside the repo. It never touches a file the project tracks; when it stops, tell the user why and settle that with them.

## 1. Recognise the repo

Record `git status --porcelain`, to compare with in step 5. Then run `guest-repo status`.

- **Not set up**: run `guest-repo init`. It finds the tracker (the original project when `origin` is a fork) and whether the user may set labels there. When it reports `ADMIN` access and `origin` is not a fork, the repo is probably the user's own: suggest `/setup-meung-skills`, and go on only if they still want a private setup.
- **Already set up**: show the settings and ask whether to **update** (run `init` again, then go to the steps that change) or **remove** (go to [Remove](#remove)).

## 2. Fill the personal profile

Skip each file that already exists, unless the user asked to change it.

- **`profile/orchestrate.md`**: when the `orchestrate` skill is installed, follow `../setup-meung-skills/orchestrate.md`, with two paths changed. The instructions file is `profile/instructions.md`, and the tables go in `profile/orchestrate.md`.
- **`profile/instructions.md`**: ask which standing instructions the user wants in every guest repo, and offer what you find in their user-level `AGENTS.md` and `CLAUDE.md` files. Keep the `## Subagents` trigger from the previous point.

## 3. Ask about this repo

Ask in one message, each with your recommendation, skipping what is settled:

1. **Tracker**: is the one `init` found right? If the repo is not on GitHub, ask how its issues work and write that to the repo's `issue-tracker.md`, in the shape of [`templates/issue-tracker.md`](templates/issue-tracker.md).
2. **Labels**, only when `labels` is `remote`: compare the project's labels (`gh label list --repo <tracker>`) with the triage roles in that template. Where they differ, propose a mapping and write it to the repo's `instructions.md`.
3. **Anything else** that applies to this repo alone, also for `instructions.md`.

Leave `docs` at `ask`: the agent asks when it first has a glossary or ADR to write.

## 4. Confirm and copy

Show the text of each file you wrote or changed in `~/.meung-skill`. Once the user accepts, run `guest-repo sync --all`.

## 5. Prove it is invisible

Run `git status --porcelain` again. This step is done when it matches step 1 exactly.

## 6. Cover new worktrees

In T3 Code, find the project whose `workspaceRoot` is this repo's main worktree (`t3_project_list`) and register the script with `t3_project_update`. `scripts` replaces the whole list, so send the existing ones back with it:

```json
{ "id": "guest-repo", "name": "Guest repo", "command": "node \"<this skill's folder>/guest-repo.mjs\" sync", "icon": "configure", "runOnWorktreeCreate": true, "async": false }
```

`async: false` matters: without it, Claude starts before the files are there. Use the installed skill's absolute path, with forward slashes. When the skill is installed only in this worktree, stop and have the user install it for their account (`npx skills add W-Kanzashi/meung-skill -g`), since the path must outlive the worktree.

Outside T3 Code, or when the repo is not a T3 project, tell the user to run `guest-repo sync` in each new worktree.

## 7. Report

Tell the user what was copied, where issues and labels go, whether new worktrees are covered, and that a running session sees the files only after a restart.

## Remove

1. Run `guest-repo remove`. If it lists edited files, ask whether to save or delete each one.
2. Remove the `guest-repo` entry from the T3 project's scripts, sending the others back unchanged.
3. Say what is left in the repo's `~/.meung-skill/repos/` folder (private glossary, ADRs, local labels) and ask before deleting it.
