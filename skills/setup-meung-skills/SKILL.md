---
name: setup-meung-skills
description: Write this repo's Project settings for installed meung-skill skills, as a short trigger in its AGENTS.md, CLAUDE.md or a local-only CLAUDE.local.md plus skill-specific files such as .agents/orchestrate.md. Run once per repo, and again to change them.
disable-model-invocation: true
---

# Setup meung-skill skills

Writes the Project settings for each installed meung-skill skill (a short trigger in `AGENTS.md` / `CLAUDE.md`, or in a local-only `CLAUDE.local.md`, and any skill-specific settings file such as `.agents/orchestrate.md`). Ask, propose, confirm, then write.

## Process

1. **Find the skills to set up.** For each file in this folder other than `SKILL.md` (e.g. [`orchestrate.md`](orchestrate.md)), check that the skill it names is installed: a sibling folder beside this one, or listed in your available skills. Tell the user which skills you will set up and which you skip as not installed. When none are installed, stop and show `npx skills add W-Kanzashi/meung-skill`.
2. **Pick the target file and read existing settings.** Ask the user whether the settings are **shared** (committed with the repo) or **local** (this machine only, never committed).
   - **Shared**: ask whether to write `AGENTS.md`, `CLAUDE.md`, or both. If both, write `AGENTS.md` and symlink `CLAUDE.md` to `AGENTS.md` (`ln -s AGENTS.md CLAUDE.md`); if `CLAUDE.md` already exists as a regular file, warn and ask before replacing it with a symlink.
   - **Local**: write `CLAUDE.local.md` at the repo root. Claude Code loads it beside `CLAUDE.md`; other agents (Codex, OpenCode...) do not read it, so tell the user. Run `git ls-files CLAUDE.local.md .agents` (plus any other settings file this run writes): `.git/info/exclude` only hides untracked files, so when one is tracked, stop and tell the user to pick shared or untrack it first. Otherwise append `/CLAUDE.local.md` and `/.agents/` to `info/exclude` under `git rev-parse --git-common-dir` (one file shared by every worktree of the repo). Tell the user these files exist only in the worktree where they are written: copy them into other worktrees, for example from a worktree-create script.

   Create the chosen file if it does not exist. Read any existing skill sections from that file (and any skill-specific settings files) before gathering settings so re-runs can edit incrementally.
3. **Run each skill's setup** by following its file, using any existing settings as the baseline. Ask one step at a time and wait for the user's answer before moving on. Each file ends with a preview of the exact text to write and asks the user to accept or request changes.
4. **Write.** Only after the user accepts the preview, replace each existing section in place (or append it) in the chosen file and write any skill-specific settings file.

Done when every confirmed file and section is written (and, for local, its exclude lines), and the user has seen the final text.
