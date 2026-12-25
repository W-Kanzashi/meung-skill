---
name: setup-meung-skills
description: Write this repo's Project settings for installed meung-skill skills, as a short trigger in its AGENTS.md or CLAUDE.md plus skill-specific files such as .agents/orchestrate.md. Run once per repo, and again to change them.
disable-model-invocation: true
---

# Setup meung-skill skills

Writes the Project settings for each installed meung-skill skill (a short trigger in `AGENTS.md` / `CLAUDE.md`, and any skill-specific settings file such as `.agents/orchestrate.md`). Ask, propose, confirm, then write.

## Process

1. **Find the skills to set up.** For each file in this folder other than `SKILL.md` (e.g. [`orchestrate.md`](orchestrate.md)), check that the skill it names is installed: a sibling folder beside this one, or listed in your available skills. Tell the user which skills you will set up and which you skip as not installed. When none are installed, stop and show `npx skills add W-Kanzashi/meung-skill`.
2. **Pick the target file and read existing settings.** The settings are committed with the repo. For a repo the user does not own, stop and suggest `/guest-repo`, which keeps them private. Ask whether to write `AGENTS.md`, `CLAUDE.md`, or both. If both, write `AGENTS.md` and symlink `CLAUDE.md` to `AGENTS.md` (`ln -s AGENTS.md CLAUDE.md`); if `CLAUDE.md` already exists as a regular file, warn and ask before replacing it with a symlink.

   Create the chosen file if it does not exist. Read any existing skill sections from that file (and any skill-specific settings files) before gathering settings so re-runs can edit incrementally.
3. **Run each skill's setup** by following its file, using any existing settings as the baseline. Ask one step at a time and wait for the user's answer before moving on. Each file ends with a preview of the exact text to write and asks the user to accept or request changes.
4. **Write.** Only after the user accepts the preview, replace each existing section in place (or append it) in the chosen file and write any skill-specific settings file.

Done when every confirmed file and section is written, and the user has seen the final text.
